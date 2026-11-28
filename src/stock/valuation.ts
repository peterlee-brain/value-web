import { MOUTAI_SECURITY_ID } from './quotes'

export const VALUATION_WINDOWS = [
  { years: 3, label: '近 3 年' },
  { years: 5, label: '近 5 年' },
  { years: 10, label: '近 10 年' },
] as const
export type ValuationWindow = (typeof VALUATION_WINDOWS)[number]['years']
export type ValuationBand = '很低' | '较低' | '适中' | '较高' | '很高'
export type ValuationBasis = 'strict' | 'restated'
const MODEL_VERSIONS = {
  strict: 'strict_pit_v1',
  restated: 'restated_v1',
} as const
export const VALUATION_METRICS = [
  { id: 'pe_ttm', label: '市盈率', formula: '总市值 ÷ 归母净利润 TTM' },
  { id: 'pb', label: '市净率', formula: '总市值 ÷ 归母净资产' },
  { id: 'ps_ttm', label: '市销率', formula: '总市值 ÷ 营业总收入 TTM' },
  {
    id: 'pcf_ttm',
    label: '市现率',
    formula: '总市值 ÷ 经营现金流净额 TTM',
  },
] as const
export type ValuationMetricId = (typeof VALUATION_METRICS)[number]['id']
export type ValuationMetric = {
  value: number | null
  percentile: number | null
  sampleCount: number
  excludedCount: number
  sampleStart: string
  sampleEnd: string
  reasons: string[]
  calculationMethod: string
  denominator: number | null
  annotations: Array<{ code: string; detail: string }>
  sampleMethods: Record<string, number>
}
export type ValuationPercentilePoint = {
  date: string
  timestamp: number
  close: number
  totalShares: number | null
  marketCap: number | null
  profitTTM: number | null
  parentEquity: number | null
  revenueTTM: number | null
  operatingCashFlowTTM: number | null
  metrics: Record<ValuationMetricId, ValuationMetric>
  compositePercentile: number | null
  windowStart: string
  windowComplete: boolean
}
export type ValuationHistory = {
  basis: ValuationBasis
  modelVersion: string
  points: ValuationPercentilePoint[]
  years: ValuationWindow
  availableStart: string
  availableEnd: string
  minSamples: number
}

type RawMetric = {
  value?: unknown
  percentile?: unknown
  sample_count?: unknown
  excluded_count?: unknown
  sample_start_date?: string
  sample_end_date?: string
  reasons?: Array<{ code?: string }>
  calculation_method?: string
  denominator?: unknown
  annotations?: Array<{ code: string; detail: string }>
  sample_methods?: Record<string, unknown>
}
type RawPoint = {
  date?: string
  close?: unknown
  total_shares?: unknown
  market_cap?: unknown
  profit_ttm?: unknown
  parent_equity?: unknown
  revenue_ttm?: unknown
  operating_cash_flow_ttm?: unknown
  metrics?: Record<string, RawMetric>
  composite_percentile?: unknown
  window_start?: string
  window_complete?: boolean
}
type Payload = {
  code?: number
  message?: string
  data?: {
    security_id?: string
    model_version?: string
    window_years?: number
    percentile_method?: string
    min_samples?: number
    available_start_date?: string
    available_end_date?: string
    points?: RawPoint[]
  }
}

export function valuationBand(percentile: number): ValuationBand {
  if (percentile <= 15) return '很低'
  if (percentile <= 35) return '较低'
  if (percentile <= 65) return '适中'
  if (percentile <= 85) return '较高'
  return '很高'
}
function decimal(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null
  if (
    typeof raw !== 'string' ||
    !/^-?\d+(\.\d+)?$/.test(raw) ||
    !Number.isFinite(Number(raw))
  )
    throw new Error('估值数据中有无效数值')
  return Number(raw)
}
function percentile(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0 || raw > 100)
    throw new Error('历史分位数据格式不正确')
  return raw
}
function count(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 0)
    throw new Error('分位样本数不正确')
  return raw
}
function timestamp(date: string): number {
  const value = Date.parse(`${date}T00:00:00Z`)
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(value) ||
    new Date(value).toISOString().slice(0, 10) !== date
  )
    throw new Error('估值日期不正确')
  return value
}
export function parseValuations(
  payload: Payload,
  years: ValuationWindow,
  basis: ValuationBasis = 'strict',
  securityId: string = MOUTAI_SECURITY_ID,
): ValuationHistory {
  const data = payload.data
  if (
    payload.code !== 0 ||
    data?.security_id !== securityId ||
    data.model_version !== MODEL_VERSIONS[basis] ||
    data.window_years !== years ||
    data.percentile_method !== 'midrank_inclusive' ||
    data.min_samples !== 20 ||
    !Array.isArray(data.points)
  )
    throw new Error(payload.message || '真实估值数据没有读到')
  const seen = new Set<string>()
  const points = data.points
    .map((row) => {
      const date = row.date ?? ''
      const time = timestamp(date)
      if (seen.has(date)) throw new Error('估值日期重复')
      seen.add(date)
      const close = decimal(row.close)
      if (close === null || close <= 0) throw new Error('估值收盘价不正确')
      const metrics = {} as Record<ValuationMetricId, ValuationMetric>
      for (const { id } of VALUATION_METRICS) {
        const item = row.metrics?.[id]
        if (!item) throw new Error('估值指标缺失')
        const value = decimal(item.value)
        const rank = percentile(item.percentile)
        const sampleCount = count(item.sample_count)
        if (
          (basis === 'strict' && value !== null && value <= 0) ||
          (rank !== null && (value === null || value <= 0 || sampleCount < 20))
        )
          throw new Error('估值与历史分位不一致')
        const calculationMethod =
          item.calculation_method ||
          (basis === 'strict' ? (id === 'pb' ? 'latest_equity' : 'ttm') : '')
        if (value !== null && !calculationMethod)
          throw new Error('估值计算口径缺失')
        const sampleMethods = Object.fromEntries(
          Object.entries(item.sample_methods ?? {}).map(([method, amount]) => [
            method,
            count(amount),
          ]),
        )
        if (
          item.sample_methods &&
          Object.values(sampleMethods).reduce(
            (sum, amount) => sum + amount,
            0,
          ) !== sampleCount
        )
          throw new Error('估值方法样本数与窗口不一致')
        metrics[id] = {
          value,
          percentile: rank,
          sampleCount,
          excludedCount: count(item.excluded_count),
          sampleStart: item.sample_start_date ?? '',
          sampleEnd: item.sample_end_date ?? '',
          reasons: (item.reasons ?? []).flatMap((reason) =>
            reason.code ? [reason.code] : [],
          ),
          calculationMethod,
          denominator: decimal(
            item.denominator === '' ? null : item.denominator,
          ),
          annotations: item.annotations ?? [],
          sampleMethods,
        }
      }
      const compositePercentile = percentile(row.composite_percentile)
      if (
        compositePercentile !== null &&
        VALUATION_METRICS.some(({ id }) => metrics[id].percentile === null)
      )
        throw new Error('综合分位缺少有效指标')
      return {
        date,
        timestamp: time,
        close,
        totalShares: decimal(row.total_shares),
        marketCap: decimal(row.market_cap),
        profitTTM: decimal(row.profit_ttm),
        parentEquity: decimal(row.parent_equity),
        revenueTTM: decimal(row.revenue_ttm),
        operatingCashFlowTTM: decimal(row.operating_cash_flow_ttm),
        metrics,
        compositePercentile,
        windowStart: row.window_start ?? '',
        windowComplete: row.window_complete ?? false,
      }
    })
    .sort((a, b) => a.timestamp - b.timestamp)
  return {
    basis,
    modelVersion: data.model_version,
    points,
    years,
    availableStart: data.available_start_date ?? '',
    availableEnd: data.available_end_date ?? '',
    minSamples: data.min_samples,
  }
}
export async function fetchValuations(
  years: ValuationWindow,
  options: {
    securityId?: string
    basis?: ValuationBasis
    startDate?: string
    endDate?: string
    signal?: AbortSignal
  } = {},
  fetcher: typeof fetch = fetch,
) {
  const params = new URLSearchParams({
    security_id: options.securityId ?? MOUTAI_SECURITY_ID,
    window_years: String(years),
    basis: options.basis ?? 'strict',
  })
  if (options.startDate) params.set('start_date', options.startDate)
  if (options.endDate) params.set('end_date', options.endDate)
  const response = await fetcher(`/api/value/v1/value/valuations?${params}`, {
    signal: options.signal,
  })
  if (!response.ok) throw new Error(`真实估值读取失败（${response.status}）`)
  return parseValuations(
    (await response.json()) as Payload,
    years,
    options.basis,
    options.securityId,
  )
}

export function valuationMethodLabel(method: string) {
  const labels: Record<string, string> = {
    ttm: 'TTM',
    main_business_ttm: '主营收入 TTM',
    annual: '完整年度',
    latest_equity: '最新披露净资产',
  }
  return labels[method] ?? (method ? '其他披露口径' : '口径待确认')
}

export function valuationMetricLabel(
  id: ValuationMetricId,
  metric?: ValuationMetric,
) {
  const label = VALUATION_METRICS.find((item) => item.id === id)!.label
  if (id === 'pb' || !metric?.calculationMethod) return label
  return `${label} ${valuationMethodLabel(metric.calculationMethod)}`
}

export function valuationFormula(id: ValuationMetricId, method?: string) {
  if (method === 'main_business_ttm') return '总市值 ÷ 主营业务收入 TTM'
  if (method === 'annual') {
    const labels = {
      pe_ttm: '归母净利润',
      pb: '归母净资产',
      ps_ttm: '营业总收入',
      pcf_ttm: '经营现金流净额',
    }
    return `总市值 ÷ 最近完整年度${labels[id]}`
  }
  return VALUATION_METRICS.find((item) => item.id === id)!.formula
}

export function valuationSampleMethods(metric: ValuationMetric) {
  const entries = Object.entries(metric.sampleMethods).filter(
    ([, amount]) => amount > 0,
  )
  if (!entries.length) return ''
  const prefix = entries.length > 1 ? '窗口含多种方法' : '窗口样本方法'
  return `${prefix}：${entries.map(([method, amount]) => `${valuationMethodLabel(method)} ${amount} 天`).join('、')}。`
}

export function valuationAnnotation(annotation: {
  code: string
  detail: string
}) {
  if (annotation.code === 'vendor_restated_financial')
    return `采用${annotation.detail.includes('eastmoney') ? '东方财富' : '供应商'}的财报修订数据，未逐份核对原始公告。`
  if (annotation.code === 'vendor_revision_pending_review')
    return '供应商修订值与已核验财报存在差异，当前沿用已核验值。'
  const date = annotation.detail.match(/^\d{4}-\d{2}-\d{2}/)?.[0]
  if (annotation.code === 'main_business_revenue_substitution')
    return '各期间统一采用主营业务收入，不能等同营业总收入。'
  if (annotation.code === 'revenue_components' && date)
    return `${date} 营业总收入由主营业务收入与其他业务收入相加。`
  if (annotation.code === 'annual_cash_flow_substitution' && date)
    return `缺少季度现金流，采用截至 ${date} 的完整年度现金流。`
  if (annotation.code === 'quarterly_cash_flow_not_disclosed' && date)
    return `${date} 对应季度现金流未披露。`
  const mixed = annotation.detail.match(
    /^(\d{4}-\d{2}-\d{2}):([^;]+);current:(.+)$/,
  )
  if (annotation.code === 'mixed_accounting_basis' && mixed) {
    const bases: Record<string, string> = {
      CAS2001: '2001 年会计准则',
      CAS2007: '2007 年会计准则',
      CAS2023_interpretation16: '解释第 16 号口径',
    }
    return `${mixed[1]} 采用${bases[mixed[2]] ?? mixed[2]}，当期采用${bases[mixed[3]] ?? mixed[3]}；比较期间未全部按同一口径重述。`
  }
  const vendor = annotation.detail.match(/^([^:]+):(\d{4}-\d{2}-\d{2})$/)
  if (annotation.code === 'vendor_effective_date' && vendor)
    return `股本生效日期 ${vendor[2]} 采用${vendor[1] === 'eastmoney' ? '东方财富' : '行情供应商'}历史记录。`
  const labels: Record<string, string> = {
    mixed_accounting_basis: '比较期间未全部按同一会计口径重述',
    mixed_comparison_basis: '比较期间未全部按同一会计口径重述',
    vendor_effective_date: '股本生效日期采用行情供应商历史记录',
    annual_cash_flow_fallback: '缺少季度现金流，采用完整年度现金流',
    annual_cash_flow_substitution: '缺少季度现金流，采用完整年度现金流',
    annual_fallback: '缺少对应期数据，采用完整年度值',
    main_business_revenue: '采用主营业务收入',
    main_business_ttm: '采用主营业务收入 TTM',
    later_disclosure_value: '采用后续披露的修订值',
    retrospective_revision: '采用后续披露的修订值',
    nonpositive_denominator: '分母非正，未参与分位',
  }
  const label = labels[annotation.code] ?? '口径说明'
  return annotation.detail ? `${label}：${annotation.detail}` : label
}

export function valuationReason(code: string) {
  const labels: Record<string, string> = {
    insufficient_samples: '有效样本不足 20 个',
    missing_valuation: '估值数据缺失',
    invalid_stored_valuation: '估值数据待核验',
    missing_financial_period: '缺少对应期财报',
    incompatible_basis: '会计口径不一致',
    nonpositive_denominator: '财务分母非正数',
    nonpositive_valuation: '估值非正，未参与分位',
    unverified_latest_filing: '原始财报待核验',
    unverified_comparative_filing: '比较期财报待核验',
    unverified_share_change: '股本变动待确认',
    coverage_unverified: '公告覆盖待核验',
    provider_metric_unavailable: '供应商未提供该期有效财务值',
  }
  return labels[code] ?? '原始数据待核验'
}
