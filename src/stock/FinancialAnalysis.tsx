import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/tremor/Card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TrendPlot, type Trend } from './TrendPlot'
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
  type ValuationWindow,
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
type Props = {
  securityId: string
  name: string
  lastDate: string
  kind: 'valuation' | 'fundamentals'
}
const symbols: Record<ValuationMetricId, string> = {
  pe_ttm: 'PE',
  pb: 'PB',
  ps_ttm: 'PS',
  pcf_ttm: 'PCF',
}

export function FinancialAnalysis({ securityId, name, lastDate, kind }: Props) {
  const [years, setYears] = useState<ValuationWindow>(10)
  const [asOf, setAsOf] = useState('')
  const [months, setMonths] = useState(60)
  const [metric, setMetric] = useState<Metric>('pe_ttm')
  const [mode, setMode] = useState<'percentile' | 'value'>('value')
  const [finance, setFinance] = useState<FinanceKey[]>([
    'profitTTM',
    'operatingCashFlowTTM',
  ])
  const today = dateOf(Date.now())
  const end = asOf || lastDate || today
  const start = periodStart(end, months)
  const query = useQuery({
    queryKey: ['stock-research-history', securityId, years, start, end],
    queryFn: ({ signal }) =>
      fetchValuations(years, {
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
  const last = points.at(-1)
  const selected = metric !== 'composite' ? last?.metrics[metric] : undefined
  const rank =
    metric === 'composite' ? last?.compositePercentile : selected?.percentile
  const valuation = kind === 'valuation'
  const percentile = metric === 'composite' || mode === 'percentile'
  const title = valuation ? '历史估值' : '财务趋势'
  const metricName =
    metric === 'composite' ? '综合估值' : valuationMetricLabel(metric, selected)
  const unit = valuation ? (percentile ? '%' : ' 倍') : ' 亿元'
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
        label: metricName + (percentile ? '分位' : '倍数'),
        color: indigo,
        values: points.map((p) =>
          metric === 'composite'
            ? p.compositePercentile
            : p.metrics[metric][percentile ? 'percentile' : 'value'],
        ),
      },
    ]
  }, [valuation, finance, points, metricName, metric, percentile])
  const days = useMemo(() => points.map((point) => point.date), [points])
  const available = lines.some((line) => line.values.some((v) => v != null))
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
            {valuation ? metricName : '财报披露值'} ·{' '}
            {valuation ? (percentile ? '历史分位（%）' : '估值倍数') : '亿元'}
          </div>
        </div>
        <div className="sr-research-controls">
          {valuation && (
            <div className="sr-switch" aria-label="估值分位窗口">
              {([3, 5, 10] as const).map((y) => (
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  aria-pressed={y === years}
                  key={y}
                  onClick={() => setYears(y)}
                >
                  {y} 年
                </Button>
              ))}
            </div>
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
        <div className="sr-value-metrics">
          {(['pe_ttm', 'pb', 'ps_ttm', 'pcf_ttm', 'composite'] as const).map(
            (id) => {
              const composite = id === 'composite'
              const val = composite
                ? last?.compositePercentile
                : last?.metrics[id]?.value
              return (
                <button
                  type="button"
                  key={id}
                  aria-pressed={metric === id}
                  onClick={() => setMetric(id)}
                >
                  <span>
                    {composite
                      ? '综合分位'
                      : valuationMetricLabel(id, last?.metrics[id]) +
                        ' · ' +
                        symbols[id]}
                  </span>
                  <strong>
                    {fmt(val)}
                    {val != null && <small>{composite ? '%' : ' 倍'}</small>}
                  </strong>
                </button>
              )
            },
          )}
        </div>
      )}
      <div className="sr-chart-tools">
        <RangeControl months={months} onChange={setMonths} />
        {valuation && (
          <div className="sr-switch" aria-label="估值图显示方式">
            {(['value', 'percentile'] as const).map((v) => (
              <button
                type="button"
                key={v}
                disabled={metric === 'composite' && v === 'value'}
                aria-pressed={v === (percentile ? 'percentile' : 'value')}
                onClick={() => setMode(v)}
              >
                {v === 'value' ? '倍数' : '分位'}
              </button>
            ))}
          </div>
        )}
      </div>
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
          lines={lines}
          unit={unit}
          percentile={valuation && percentile}
          height={330}
          ariaLabel={name + title}
        />
      ) : (
        <Unavailable
          message={
            query.isError
              ? query.error.message
              : query.isPending
                ? '正在读取历史数据…'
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
            {points[0].date} — {last.date}
          </span>
          <span>
            {valuation && rank != null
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
              采用不复权收盘价与对应股本。分位依据截至该日近 {years}{' '}
              年的正值交易日，同值取平均排名，每项至少需要 20 个有效样本。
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
