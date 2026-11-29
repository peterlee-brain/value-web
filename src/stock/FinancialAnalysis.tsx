import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/tremor/Card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TrendPlot, type Trend, type TrendGuide, type TrendMark } from './TrendPlot'
import { bollinger, percentileRanks, quantile } from './bands'
import { blue, dateOf, fmt, indigo, teal, periodStart } from './charts'
import { RangeControl, Unavailable } from './StockControls'
import {
  fetchValuations,
  VALUATION_METRICS,
  valuationAnnotation,
  valuationBand,
  valuationFormula,
  valuationMetricLabel,
  valuationReason,
  valuationSampleMethods,
  type ValuationMetricId,
  type ValuationPercentilePoint,
} from './valuation'

const emptyPoints: ValuationPercentilePoint[] = []
const financeSeries = [
  { key: 'revenueTTM', label: '营业总收入 TTM', color: blue },
  { key: 'profitTTM', label: '归母净利润 TTM', color: indigo },
  { key: 'operatingCashFlowTTM', label: '经营现金流净额 TTM', color: teal },
  { key: 'parentEquity', label: '归母净资产', color: '#80679d' },
] as const
type FinanceKey = (typeof financeSeries)[number]['key']
type Metric = ValuationMetricId | 'composite'
type SpanMonths = (typeof spans)[number][1]
type Window = { from: string; to: string }
type Props = {
  securityId: string
  name: string
  lastDate: string
  kind: 'valuation' | 'fundamentals'
  range?: Window
  hoverDate?: string
  onHoverDate?: (date: string | undefined) => void
}

function sliceBounds(dates: string[], range?: Window) {
  if (!range || dates.length === 0) return [0, dates.length] as const
  const bound = (date: string, after: boolean) => {
    let low = 0
    let high = dates.length
    while (low < high) {
      const mid = (low + high) >> 1
      if (after ? dates[mid] <= date : dates[mid] < date) low = mid + 1
      else high = mid
    }
    return low
  }
  return [bound(range.from, false), bound(range.to, true)] as const
}
const aboveBand = '#dc2626'
const belowBand = '#059669'
const highLine = '#fb475d'
const midLine = '#ff7f5b'
const lowLine = '#00b985'
const spans = [
  ['成立以来', 0],
  ['近 10 年', 120],
  ['近 5 年', 60],
  ['近 3 年', 36],
] as const
const metricOrder = ['composite', 'pe_ttm', 'pb', 'ps_ttm', 'pcf_ttm'] as const
const shortMetricName: Record<Metric, string> = {
  composite: '综合估值',
  pe_ttm: '市盈率',
  pb: '市净率',
  ps_ttm: '市销率',
  pcf_ttm: '市现率',
}

function compactNumber(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return '—'
  return value.toLocaleString('zh-CN', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  })
}

function bandColor(band: string) {
  if (band === '很高' || band === '较高') return highLine
  if (band === '适中') return midLine
  return lowLine
}

export function FinancialAnalysis({
  securityId,
  name,
  lastDate,
  kind,
  range,
  hoverDate,
  onHoverDate,
}: Props) {
  const [span, setSpan] = useState<SpanMonths>(120)
  const [asOf, setAsOf] = useState('')
  const [months, setMonths] = useState(60)
  const [metric, setMetric] = useState<Metric>('pe_ttm')
  const [band, setBand] = useState(false)
  const [pickedDate, setPickedDate] = useState<string>()
  const [finance, setFinance] = useState<FinanceKey[]>([
    'profitTTM',
    'operatingCashFlowTTM',
  ])
  const today = dateOf(Date.now())
  const end = asOf || lastDate || today
  const start = kind === 'valuation' ? '' : periodStart(end, months)
  const query = useQuery({
    queryKey: ['stock-research-history', securityId, 10, start, end],
    queryFn: ({ signal }) =>
      fetchValuations(10, {
        securityId,
        basis: 'restated',
        startDate: start,
        endDate: end,
        signal,
      }),
    staleTime: 300_000,
    retry: 1,
  })
  const points = query.data?.points ?? emptyPoints
  const valuation = kind === 'valuation'
  const chartPoints = useMemo(() => {
    if (!valuation || span === 0) return points
    const from = periodStart(end, span)
    return from ? points.filter((point) => point.date >= from) : points
  }, [valuation, span, end, points])
  const [viewFrom, viewTo] = useMemo(
    () =>
      sliceBounds(
        chartPoints.map((point) => point.date),
        valuation ? range : undefined,
      ),
    [chartPoints, valuation, range],
  )
  const focusIndex = viewTo > viewFrom ? viewTo - 1 : chartPoints.length - 1
  const last = chartPoints[focusIndex] ?? points.at(-1)
  const periodEnd = chartPoints.at(-1)?.date
  const focusedAway = Boolean(last && periodEnd && last.date !== periodEnd)
  const selected = metric !== 'composite' ? last?.metrics[metric] : undefined
  const percentile = metric === 'composite'
  const title = valuation ? '估值与分位' : '财务趋势'
  const metricName = shortMetricName[metric]
  const spanName =
    span === 0 ? '成立以来' : span === 36 ? '近三年' : span === 60 ? '近五年' : '近十年'
  const ranks = useMemo(() => {
    if (!valuation) return null
    const byMetric = {
      pe_ttm: percentileRanks(chartPoints.map((point) => point.metrics.pe_ttm.value)),
      pb: percentileRanks(chartPoints.map((point) => point.metrics.pb.value)),
      ps_ttm: percentileRanks(chartPoints.map((point) => point.metrics.ps_ttm.value)),
      pcf_ttm: percentileRanks(
        chartPoints.map((point) => point.metrics.pcf_ttm.value),
      ),
    }
    const composite = chartPoints.map((_, index) => {
      const parts = [
        byMetric.pe_ttm[index],
        byMetric.pb[index],
        byMetric.ps_ttm[index],
        byMetric.pcf_ttm[index],
      ]
      const ready = parts.filter((part): part is number => part != null)
      if (ready.length !== parts.length) return null
      return ready.reduce((sum, part) => sum + part, 0) / ready.length
    })
    return { byMetric, composite }
  }, [valuation, chartPoints])
  const compositeRank =
    focusIndex >= 0 ? (ranks?.composite[focusIndex] ?? null) : null
  const rank = ranks
    ? metric === 'composite'
      ? compositeRank
      : (ranks.byMetric[metric][focusIndex] ?? null)
    : metric === 'composite'
      ? last?.compositePercentile ?? null
      : selected?.percentile ?? null
  const unit = valuation ? (percentile ? '%' : '') : ' 亿元'
  const lines: Trend[] = useMemo(() => {
    if (!valuation)
      return financeSeries
        .filter((s) => finance.includes(s.key))
        .map((s) => ({
          label: s.label,
          color: s.color,
          step: true,
          values: points.map((p) =>
            p[s.key] == null ? null : Number((p[s.key]! / 1e8).toFixed(2)),
          ),
        }))
    return [
      {
        label: metricName,
        color: indigo,
        values: chartPoints.slice(viewFrom, viewTo).map((point, offset) =>
          metric === 'composite'
            ? ranks?.composite[viewFrom + offset] ?? null
            : point.metrics[metric].value,
        ),
      },
    ]
  }, [valuation, finance, points, chartPoints, metricName, metric, ranks, viewFrom, viewTo])
  const days = useMemo(
    () =>
      (valuation ? chartPoints.slice(viewFrom, viewTo) : points).map(
        (point) => point.date,
      ),
    [valuation, chartPoints, points, viewFrom, viewTo],
  )
  const periodValues = useMemo(() => {
    if (!valuation) return [] as Array<number | null>
    return chartPoints.map((point, index) =>
      metric === 'composite'
        ? ranks?.composite[index] ?? null
        : point.metrics[metric].value,
    )
  }, [valuation, chartPoints, metric, ranks])
  const seriesValues = periodValues.slice(viewFrom, viewTo)
  const bands = useMemo(() => {
    if (!valuation || !band || percentile) return null
    return bollinger(periodValues).slice(viewFrom, viewTo)
  }, [valuation, band, percentile, periodValues, viewFrom, viewTo])
  const guides: TrendGuide[] = valuation && !percentile
    ? (
        [
          [0.75, '高估', highLine],
          [0.5, '适中', midLine],
          [0.25, '低估', lowLine],
        ] as const
      ).flatMap(([ratio, name, color]) => {
        const level = quantile(periodValues, ratio)
        if (level == null) return []
        return [
          {
            y: level,
            label: name + ' ' + fmt(level, level >= 10 ? 1 : 2),
            color,
            dash: false,
          },
        ]
      })
    : []
  const plotLines: Trend[] = bands
    ? [
        ...lines,
        {
          label: '64日均线',
          color: '#b45309',
          width: 1.5,
          quiet: true,
          values: bands.map((item) => item.ma),
        },
        {
          label: '上轨',
          color: '#64748b',
          width: 1.25,
          dash: true,
          quiet: true,
          values: bands.map((item) => item.upper),
        },
        {
          label: '下轨',
          color: '#64748b',
          width: 1.25,
          dash: true,
          quiet: true,
          values: bands.map((item) => item.lower),
        },
      ]
    : lines
  const marks: TrendMark[] = bands
    ? [
        {
          label: '高于上轨',
          color: aboveBand,
          values: seriesValues.map((value, index) => {
            const upper = bands[index]?.upper
            return value != null && upper != null && value > upper ? value : null
          }),
        },
        {
          label: '低于下轨',
          color: belowBand,
          values: seriesValues.map((value, index) => {
            const lower = bands[index]?.lower
            return value != null && lower != null && value < lower ? value : null
          }),
        },
      ]
    : []
  const domain = useMemo(() => {
    if (!valuation || percentile) return undefined
    const numbers = [
      ...plotLines.flatMap((line) => line.values),
      ...guides.map((guide) => guide.y),
    ].filter((value): value is number => value != null && Number.isFinite(value))
    if (!numbers.length) return undefined
    const low = Math.min(...numbers)
    const high = Math.max(...numbers)
    const pad = (high - low) * 0.08 || Math.abs(high) * 0.05 || 1
    return [low - pad, high + pad] as [number, number]
  }, [valuation, percentile, plotLines, guides])
  const available = lines.some((line) => line.values.some((v) => v != null))
  const pickedIndex = chartPoints.findIndex((point) => point.date === pickedDate)
  const picked = pickedIndex >= 0 ? chartPoints[pickedIndex] : undefined
  const pickedRank =
    pickedIndex < 0 || !ranks
      ? null
      : metric === 'composite'
        ? ranks.composite[pickedIndex]
        : ranks.byMetric[metric][pickedIndex]
  function toggleFinance(key: FinanceKey) {
    setFinance((current) =>
      current.includes(key)
        ? current.length === 1
          ? current
          : current.filter((k) => k !== key)
        : [...current, key],
    )
  }
  return (
    <Card className="sr-chart-surface sr-full">
      <div className="sr-panel-title sr-flex-title">
        <div>
          <h2>{title}</h2>
          <div className="sr-legend">
            <i />
            {valuation
              ? percentile
                ? '综合分位'
                : metricName + '，悬停查看百分位'
              : '财报披露值 · 亿元'}
          </div>
        </div>
        <div className="sr-research-controls">
          {valuation && (
            <div className="sr-switch" aria-label="估值区间">
              {spans.map(([label, value]) => (
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  aria-pressed={value === span}
                  key={label}
                  onClick={() => setSpan(value)}
                >
                  {label}
                </Button>
              ))}
            </div>
          )}
          {valuation && (
            <button
              type="button"
              className="sr-ma"
              aria-pressed={band}
              onClick={() => setBand((current) => !current)}
            >
              布林带
            </button>
          )}
          <label className="sr-date-field">
            截至
            <Input
              aria-label="数据截至日期"
              type="date"
              max={today}
              value={asOf}
              onChange={(e) => setAsOf(e.target.value)}
            />
          </label>
          {asOf && (
            <button
              type="button"
              className="sr-link"
              onClick={() => setAsOf('')}
            >
              最新
            </button>
          )}
        </div>
      </div>
      {valuation && (
        <>
        <div className="sr-value-metrics">
          {metricOrder.map((id) => {
            const composite = id === 'composite'
            const val = composite ? compositeRank : last?.metrics[id]?.value
            const word =
              composite && compositeRank != null
                ? valuationBand(compositeRank)
                : null
            return (
              <button
                type="button"
                key={id}
                aria-pressed={metric === id}
                onClick={() => setMetric(id)}
              >
                <span>{shortMetricName[id]}</span>
                <strong style={word ? { color: bandColor(word) } : undefined}>
                  {word ?? compactNumber(val)}
                </strong>
              </button>
            )
          })}
        </div>
        <p className="sr-val-note">
          {percentile ? (
            rank == null ? (
              spanName + '样本不足，暂无综合分位'
            ) : (
              <>
                {focusedAway ? last?.date + '：' : ''}
                {spanName}综合估值分位
                <b style={{ color: bandColor(valuationBand(rank)) }}>
                  {fmt(rank, 1)}%
                </b>
                ，估值
                <b style={{ color: bandColor(valuationBand(rank)) }}>
                  {valuationBand(rank)}
                </b>
              </>
            )
          ) : rank == null ? (
            spanName + '正值样本不足，暂无分位'
          ) : (
            <>
              {focusedAway ? last?.date + '：' : '历史：'}
              高于{spanName}{' '}
              <b style={{ color: bandColor(valuationBand(rank)) }}>
                {fmt(rank, 1)}%
              </b>{' '}
              的时间。
            </>
          )}
        </p>
        </>
      )}
      {!valuation && (
        <div className="sr-chart-tools">
          <RangeControl months={months} onChange={setMonths} />
        </div>
      )}
      {valuation && (
        <div className="sr-key sr-ma-keys">
          {guides.map((guide) => (
            <span key={guide.label} style={{ color: guide.color }}>
              {guide.label}
            </span>
          ))}
          {band && (
            <>
              <span style={{ color: '#b45309' }}>64日均线</span>
              <span style={{ color: '#64748b' }}>±2 倍标准差</span>
              <span style={{ color: aboveBand }}>高于上轨</span>
              <span style={{ color: belowBand }}>低于下轨</span>
            </>
          )}
        </div>
      )}
      {valuation && picked && (
        <p className="sr-pick" role="status">
          <b>{picked.date}</b>
          {metric !== 'composite' && (
            <span>倍数 {compactNumber(picked.metrics[metric].value)}</span>
          )}
          <span>
            百分位{' '}
            {pickedRank == null
              ? '—'
              : fmt(pickedRank, 1) + '% · ' + valuationBand(pickedRank)}
          </span>
        </p>
      )}
      {!valuation && (
        <div className="sr-key">
          {financeSeries.map((s) => (
            <button
              key={s.key}
              type="button"
              aria-pressed={finance.includes(s.key)}
              disabled={finance.length === 1 && finance[0] === s.key}
              onClick={() => toggleFinance(s.key)}
            >
              <i style={{ background: s.color }} />
              {s.label}
            </button>
          ))}
        </div>
      )}
      {available ? (
        <TrendPlot
          days={days}
          lines={plotLines}
          unit={unit}
          percentile={valuation && percentile}
          height={330}
          hoverDate={hoverDate}
          onHoverDate={onHoverDate}
          ariaLabel={name + title}
          guides={guides}
          marks={marks}
          domain={domain}
          onPick={valuation ? setPickedDate : undefined}
          detail={
            valuation
              ? (date) => {
                  if (metric === 'composite') return []
                  const index = chartPoints.findIndex((item) => item.date === date)
                  const value =
                    index < 0 || !ranks ? null : ranks.byMetric[metric][index]
                  return [
                    {
                      label: '百分位',
                      value:
                        value == null
                          ? '—'
                          : fmt(value, 1) + '%',
                    },
                  ]
                }
              : undefined
          }
        />
      ) : (
        <Unavailable
          message={
            query.isError
              ? query.error.message
              : query.isPending
                ? '正在读取历史数据…'
                : range && viewTo <= viewFrom
                  ? '当前价格区间内没有估值数据'
                  : points.length
                    ? '该区间没有有效指标值'
                    : '该区间暂无已计算的历史数据'
          }
          onRetry={query.isError ? () => void query.refetch() : undefined}
        />
      )}
      {last && (
        <div className="sr-chart-footer">
          <span>
            {(valuation ? days[0] : points[0].date) +
              ' — ' +
              (valuation ? days.at(-1) : last.date)}
          </span>
          <span>
            {valuation
              ? (days.length || points.length) + ' 个交易日'
              : rank != null
                ? '历史分位 ' + fmt(rank, 1) + '% · ' + valuationBand(rank)
                : '回溯修订口径'}
          </span>
        </div>
      )}
      <details className="sr-method">
        <summary>数据与计算口径</summary>
        <p>历史数据采用回溯修订口径，可能包含当时尚未披露的修订值。</p>
        {valuation ? (
          <>
            <p>
              {metric === 'composite'
                ? '四项指标均有有效分位时取等权平均。'
                : valuationFormula(metric, selected?.calculationMethod) + '。'}
              采用不复权收盘价与对应股本。百分位是该倍数在当前所选区间全部正值里的位置，同值取平均排名，至少需要 20 个有效样本。低估、适中、高估分别是这些正值的 25%、50%、75% 分位。
            </p>
            {selected && (
              <p>
                正值样本 {selected.sampleCount} 天，未纳入{' '}
                {selected.excludedCount} 天。
                {selected.sampleStart &&
                  selected.sampleEnd &&
                  selected.sampleStart + ' 至 ' + selected.sampleEnd + '。'}
                {valuationSampleMethods(selected)}
                {selected.reasons.map(valuationReason).join('、')}
              </p>
            )}
            {last && !last.windowComplete && <p>可用历史不足所选窗口。</p>}
          </>
        ) : (
          <p>
            收入、归母净利润与经营现金流净额使用最近十二个月（TTM）。净资产采用期末存量，历史财务值在更新时形成阶梯。缺失区间保留断点。
          </p>
        )}
        {last &&
          (metric === 'composite' || !valuation
            ? VALUATION_METRICS.map((m) => m.id)
            : [metric]
          ).flatMap((id) =>
            last.metrics[id].annotations.map((item, i) => (
              <p key={id + i}>
                {valuationMetricLabel(id)} · {valuationAnnotation(item)}
              </p>
            )),
          )}
      </details>
    </Card>
  )
}
