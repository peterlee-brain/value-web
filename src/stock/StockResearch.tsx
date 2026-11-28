// Dashboard layout adapted from Tremor Blocks page-shell-01.
// https://github.com/tremorlabs/tremor-blocks/blob/main/src/content/components/page-shells/page-shell-01.tsx
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowDownRight,
  ArrowUpRight,
  CandlestickChart,
  ChartNoAxesCombined,
  ChevronRight,
  CircleHelp,
  ListFilter,
  Minus,
} from 'lucide-react'
import { Card } from '@/components/tremor/Card'
import { Button } from '@/components/ui/button'
import { StockKline } from './StockKline'
import { TrendPlot, type Trend } from './TrendPlot'
import { blue, dateOf, fmt, indigo, teal, periodStart } from './charts'
import { stockKlineQueryOptions, type StockBar } from './quotes'
import { stockVolatility } from './risk'
import { fetchValuations, type ValuationPercentilePoint } from './valuation'
import { FinancialAnalysis } from './FinancialAnalysis'
import { RangeControl, Unavailable } from './StockControls'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import './stock.css'

type Props = { securityId: string; name: string; onOpenDirectory: () => void }
const tabs = ['行情走势', '估值分析', '财务表现', '波动风险'] as const
type Tab = (typeof tabs)[number]
const exchanges: Record<string, string> = {
  XSHG: '上海证券交易所',
  XSHE: '深圳证券交易所',
  XBSE: '北京证券交易所',
}
const EMPTY_BARS: StockBar[] = []
const signed = (n: number) => (n > 0 ? '+' : '') + fmt(n)
const cash = (value: number | null | undefined) =>
  value == null
    ? '—'
    : value >= 1e12
      ? fmt(value / 1e12) + ' 万亿'
      : fmt(value / 1e8) + ' 亿'

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="sr-metric">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

function Snapshot({
  latest,
  bars,
  adjustment,
}: {
  latest?: ValuationPercentilePoint
  bars: StockBar[]
  adjustment?: string
}) {
  const last = bars.at(-1)
  const yearStart = last ? periodStart(dateOf(last.timestamp), 12) : ''
  const annual = bars.filter((bar) => dateOf(bar.timestamp) >= yearStart)
  const low = annual.length ? Math.min(...annual.map((b) => b.low)) : NaN
  const high = annual.length ? Math.max(...annual.map((b) => b.high)) : NaN
  const marker =
    last && high > low
      ? Math.min(100, Math.max(0, ((last.close - low) / (high - low)) * 100))
      : 0
  return (
    <Card className="sr-snapshot">
      <div className="sr-panel-title">
        <h3>行情速览</h3>
      </div>
      <dl>
        <Metric label="开盘价" value={fmt(last?.open)} />
        <Metric label="最高价" value={fmt(last?.high)} />
        <Metric label="最低价" value={fmt(last?.low)} />
        <Metric label="总市值" value={cash(latest?.marketCap)} />
        <Metric
          label="市盈率"
          value={
            latest?.metrics.pe_ttm.value != null
              ? fmt(latest.metrics.pe_ttm.value) + ' 倍'
              : '—'
          }
        />
        <Metric
          label="市净率"
          value={
            latest?.metrics.pb.value != null
              ? fmt(latest.metrics.pb.value) + ' 倍'
              : '—'
          }
        />
      </dl>
      {annual.length > 1 && (
        <div className="sr-span">
          <div className="sr-span-label">
            近一年价格区间
            <span>{adjustment === 'none' ? '不复权' : '前复权'}</span>
          </div>
          <div className="sr-track">
            <i style={{ left: marker + '%' }} />
          </div>
          <div className="sr-span-values">
            <span>{fmt(low)}</span>
            <span>{fmt(high)}</span>
          </div>
        </div>
      )}
      {latest && <small>估值截至 {latest.date}</small>}
    </Card>
  )
}

function ResearchContent({ securityId, name, onOpenDirectory }: Props) {
  const [tab, setTab] = useState<Tab>('行情走势')
  const [months, setMonths] = useState(12)
  const [candles, setCandles] = useState(false)
  const [ma, setMa] = useState(false)
  const [candleHover, setCandleHover] = useState<string>()
  const [linkedDate, setLinkedDate] = useState<string>()
  const [code, exchange] = securityId.split('.')
  const prices = useQuery(stockKlineQueryOptions(securityId))
  const bars = prices.data?.bars ?? EMPTY_BARS
  const quote = prices.data?.quote
  const lastDate = quote?.date ?? ''
  const start = periodStart(lastDate, months)
  const snapshot = useQuery({
    queryKey: ['stock-research-history', securityId, 10, start, lastDate],
    enabled: Boolean(lastDate),
    queryFn: ({ signal }) =>
      fetchValuations(10, {
        securityId,
        basis: 'restated',
        startDate: start,
        endDate: lastDate,
        signal,
      }),
    staleTime: 300_000,
    retry: 1,
  })
  const latest = snapshot.data?.points.at(-1)
  const shown = useMemo(
    () => bars.filter((b) => !start || dateOf(b.timestamp) >= start),
    [bars, start],
  )
  const days = useMemo(() => shown.map((bar) => dateOf(bar.timestamp)), [shown])
  const pricesToPlot = useMemo(() => {
    const series: Trend[] = [
      {
        label: '收盘价',
        color: blue,
        values: shown.map((bar) => bar.close),
        area: true,
      },
      {
        label: '成交量',
        color: '#c9d8ef',
        volume: true,
        values: shown.map((bar) => bar.volume ?? null),
      },
    ]
    if (ma) {
      const offset = bars.length - shown.length
      for (const [n, color] of [
        [5, '#d97706'],
        [20, '#0891b2'],
        [60, '#786bc5'],
      ] as const) {
        series.push({
          label: 'MA' + n,
          color,
          values: shown.map((_, index) => {
            const end = offset + index + 1
            return end < n
              ? null
              : bars
                  .slice(end - n, end)
                  .reduce((sum, bar) => sum + bar.close, 0) / n
          }),
        })
      }
    }
    return series
  }, [shown, bars, ma])
  const linked = useMemo(() => {
    const byDate = new Map(
      snapshot.data?.points.map((point) => [point.date, point]),
    )
    const observations = days.map((day) => byDate.get(day))
    const pe: Trend[] = [
      {
        label: 'PE TTM',
        color: indigo,
        values: observations.map((point) =>
          point?.metrics.pe_ttm.calculationMethod === 'ttm'
            ? point.metrics.pe_ttm.value
            : null,
        ),
      },
    ]
    const finance: Trend[] = [
      {
        label: '归母净利润 TTM',
        color: indigo,
        step: true,
        values: observations.map((point) =>
          point?.profitTTM != null ? point.profitTTM / 1e8 : null,
        ),
      },
      {
        label: '经营现金流净额 TTM',
        color: teal,
        step: true,
        values: observations.map((point) =>
          point?.operatingCashFlowTTM != null
            ? point.operatingCashFlowTTM / 1e8
            : null,
        ),
      },
    ]
    return { pe, finance }
  }, [snapshot.data, days])
  const group = securityId + '-overview'

  const risk = useMemo(
    () => stockVolatility(prices.data?.adjustment === 'qfq' ? bars : []),
    [prices.data?.adjustment, bars],
  )
  const rolling = useMemo(
    () => risk.rolling.filter((p) => !start || dateOf(p.timestamp) >= start),
    [risk, start],
  )
  const riskLines = useMemo(
    () => [
      {
        label: '20 日年化波动率',
        color: indigo,
        values: rolling.map((p) =>
          p.vol == null ? null : Number((p.vol * 100).toFixed(3)),
        ),
      },
    ],
    [rolling],
  )
  const adjusted = prices.data?.adjustment === 'qfq'
  const priceMessage = prices.isError
    ? prices.error.message
    : prices.isPending
      ? '正在读取日线…'
      : '该股票暂无已入库日线'
  const change = quote?.changePct
  const isPrice = tab === '行情走势'
  const isRisk = tab === '波动风险'
  const Arrow =
    change == null || change === 0
      ? Minus
      : change > 0
        ? ArrowUpRight
        : ArrowDownRight
  const pct = (v: number | null) => (v == null ? '—' : fmt(v * 100) + '%')
  return (
    <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)} asChild>
      <article className="stock-research">
        <header className="sr-hero flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="sr-crumb">
              <button type="button" onClick={onOpenDirectory}>
                A 股市场
              </button>
              <ChevronRight size={13} />
              <span>个股研究</span>
            </div>
            <div className="sr-identity">
              <h1>{name || code}</h1>
              <span className="sr-code">{code}</span>
            </div>
            <span className="sr-exchange">
              {exchanges[exchange] ?? exchange} · 人民币
            </span>
          </div>
          <div className="sr-hero-quote">
            <div className="sr-last">
              <span>¥</span>
              {fmt(quote?.last)}
            </div>
            {change != null && quote?.change != null && (
              <div
                className={
                  'sr-change ' +
                  (change > 0 ? 'up' : change < 0 ? 'down' : 'flat')
                }
              >
                <Arrow size={15} strokeWidth={2.5} />
                {signed(quote.change)}（{signed(change * 100)}%）
              </div>
            )}
            <div className="sr-date">
              {quote
                ? quote.date + ' 收盘'
                : prices.isPending
                  ? '正在读取行情'
                  : '暂无收盘报价'}
            </div>
          </div>
        </header>
        <TabsList className="sr-tabs" aria-label="个股研究视图">
          {tabs.map((t) => (
            <TabsTrigger value={t} key={t}>
              {t}
            </TabsTrigger>
          ))}
        </TabsList>
        {isPrice && (
          <TabsContent value="行情走势" asChild>
            <div className="sr-overview">
              <Card className="sr-chart-surface">
                <div className="sr-panel-title">
                  <div>
                    <h2>价格走势</h2>
                    <div className="sr-legend">
                      <i />
                      {prices.data
                        ? adjusted
                          ? '前复权'
                          : '不复权'
                        : '日线'}{' '}
                      · 人民币
                    </div>
                  </div>
                  <div className="sr-chart-modes" aria-label="行情图类型">
                    <button
                      type="button"
                      title="收盘价曲线"
                      aria-label="收盘价曲线"
                      aria-pressed={!candles}
                      onClick={() => setCandles(false)}
                    >
                      <ChartNoAxesCombined size={16} />
                    </button>
                    <button
                      type="button"
                      title="日K蜡烛图"
                      aria-label="日K蜡烛图"
                      aria-pressed={candles}
                      onClick={() => setCandles(true)}
                    >
                      <CandlestickChart size={16} />
                    </button>
                  </div>
                </div>
                <div className="sr-chart-tools">
                  <RangeControl months={months} onChange={setMonths} />
                  <button
                    className="sr-ma"
                    hidden={candles}
                    type="button"
                    aria-pressed={ma}
                    onClick={() => setMa(!ma)}
                  >
                    <ListFilter size={14} />
                    均线
                  </button>
                </div>
                {(ma || candles) && (
                  <div className="sr-key sr-ma-keys">
                    <span style={{ color: '#ba833e' }}>MA5</span>
                    <span style={{ color: '#527da4' }}>MA20</span>
                    <span style={{ color: '#9470aa' }}>MA60</span>
                  </div>
                )}
                {shown.length ? (
                  candles ? (
                    <StockKline
                      name={name}
                      securityId={securityId}
                      bars={shown}
                      adjustment={prices.data?.adjustment}
                      onHoverDate={setCandleHover}
                      linkedDate={linkedDate}
                    />
                  ) : (
                    <TrendPlot
                      days={days}
                      lines={pricesToPlot}
                      unit=" 元"
                      height={290}
                      group={group}
                      ariaLabel={name + '价格与成交量图'}
                    />
                  )
                ) : (
                  <Unavailable
                    message={priceMessage}
                    onRetry={
                      prices.isError ? () => void prices.refetch() : undefined
                    }
                  />
                )}
                <div className="sr-chart-footer">
                  <span>
                    {shown.length
                      ? dateOf(shown[0].timestamp) + ' — ' + lastDate
                      : '日线数据'}
                  </span>
                  <span>
                    {shown.length
                      ? shown.length +
                        ' 个交易日 · ' +
                        (candles ? 'K 线内可缩放' : '底部为成交量')
                      : ''}
                  </span>
                </div>
                {!adjusted && bars.length > 0 && (
                  <div className="sr-note">
                    复权依据暂缺，当前为不复权价格。
                    <button type="button" onClick={() => void prices.refetch()}>
                      重试复权
                    </button>
                  </div>
                )}
              </Card>
              {bars.length > 0 && (
                <div className="sr-related grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {[
                    {
                      name: '历史市盈率',
                      lines: linked.pe,
                      unit: ' 倍',
                      view: '估值分析' as Tab,
                      subtitle: 'PE TTM · 倍',
                    },
                    {
                      name: '盈利与现金流',
                      lines: linked.finance,
                      unit: ' 亿元',
                      view: '财务表现' as Tab,
                      subtitle: 'TTM · 亿元',
                    },
                  ].map((card) => (
                    <Card className="sr-related-card" key={card.name}>
                      <div className="sr-panel-title">
                        <div>
                          <h3>{card.name}</h3>
                          <span className="sr-legend">{card.subtitle}</span>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label={'查看' + card.name + '详情'}
                          onClick={() => setTab(card.view)}
                        >
                          <ChevronRight size={15} />
                        </Button>
                      </div>
                      {card.lines.length > 1 && (
                        <div className="sr-key">
                          {card.lines.map((line) => (
                            <span key={line.label}>
                              <i style={{ background: line.color }} />
                              {line.label}
                            </span>
                          ))}
                        </div>
                      )}
                      {card.lines.some((line) =>
                        line.values.some((v) => v != null),
                      ) ? (
                        <TrendPlot
                          days={days}
                          lines={card.lines}
                          unit={card.unit}
                          height={166}
                          group={group}
                          hoverDate={candles ? candleHover : undefined}
                          onHoverDate={candles ? setLinkedDate : undefined}
                          ariaLabel={name + card.name}
                        />
                      ) : (
                        <Unavailable
                          message={
                            snapshot.isPending
                              ? '正在读取历史数据…'
                              : snapshot.isError
                                ? snapshot.error.message
                                : '该区间暂无已核验的可绘制数据'
                          }
                          onRetry={
                            snapshot.isError
                              ? () => void snapshot.refetch()
                              : undefined
                          }
                        />
                      )}
                      <div className="sr-chart-footer">回溯修订口径</div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>
        )}
        {isRisk && (
          <TabsContent value="波动风险" asChild>
            <Card className="sr-chart-surface sr-full">
              <div className="sr-panel-title">
                <div>
                  <h2>历史波动率</h2>
                  <div className="sr-legend">
                    <i />
                    20 日滚动年化波动率
                  </div>
                </div>
                <RangeControl months={months} onChange={setMonths} />
              </div>
              {rolling.some((p) => p.vol != null) ? (
                <TrendPlot
                  days={rolling.map((p) => dateOf(p.timestamp))}
                  lines={riskLines}
                  height={315}
                  unit="%"
                  ariaLabel={name + '20日滚动年化波动率'}
                />
              ) : (
                <Unavailable
                  message={
                    prices.isPending || prices.isError
                      ? priceMessage
                      : adjusted
                        ? '需要至少 21 个有效复权收盘价'
                        : '可用复权日线不足，暂无波动率'
                  }
                  onRetry={
                    prices.isError ? () => void prices.refetch() : undefined
                  }
                />
              )}
              <dl className="sr-risk-metrics">
                {[
                  ['20 日年化', pct(risk.hv20)],
                  ['60 日年化', pct(risk.hv60)],
                  ['120 日年化', pct(risk.hv120)],
                  ['14 日真实波幅', fmt(risk.atr14)],
                  ['波幅 / 现价', pct(risk.atrPct)],
                ].map(([label, value]) => (
                  <Metric key={label} label={label} value={value} />
                ))}
              </dl>
              <div className="sr-note">
                <CircleHelp size={14} />
                采用日对数收益样本标准差，以 252 个交易日年化。
              </div>
            </Card>
          </TabsContent>
        )}
        {(tab === '财务表现' || tab === '估值分析') && (
          <TabsContent value={tab}>
            <FinancialAnalysis
              securityId={securityId}
              name={name}
              lastDate={lastDate}
              kind={tab === '财务表现' ? 'fundamentals' : 'valuation'}
            />
          </TabsContent>
        )}
        {isPrice && bars.length > 0 && (
          <Snapshot
            latest={latest}
            bars={bars}
            adjustment={prices.data?.adjustment}
          />
        )}
        {isPrice && latest && (
          <Card className="sr-latest">
            <div className="sr-panel-title">
              <h3>基本面快照</h3>
              <button
                type="button"
                className="sr-link"
                onClick={() => setTab('财务表现')}
              >
                查看历史
                <ChevronRight size={14} />
              </button>
            </div>
            <dl className="sr-summary-metrics">
              <Metric label="归母净利润 TTM" value={cash(latest.profitTTM)} />
              <Metric label="营业总收入 TTM" value={cash(latest.revenueTTM)} />
              <Metric
                label="经营现金流净额 TTM"
                value={cash(latest.operatingCashFlowTTM)}
              />
              <Metric label="归母净资产" value={cash(latest.parentEquity)} />
            </dl>
          </Card>
        )}
      </article>
    </Tabs>
  )
}
export default function StockResearch(props: Props) {
  return <ResearchContent key={props.securityId} {...props} />
}
