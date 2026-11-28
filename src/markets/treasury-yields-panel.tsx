import { Card } from '@/components/tremor/Card'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { MacroChart } from './macro-chart'
import {
  fetchTreasuryYields,
  treasuryBollingerBands,
  treasurySpread,
  TREASURY_BOLL_PERIOD,
  type TreasuryPoint,
  type TreasurySeries,
} from './treasury-yields'

function YieldChart({
  title,
  points,
}: {
  title: string
  points: TreasuryPoint[]
}) {
  const last = points[points.length - 1]
  if (!last)
    return (
      <p className="text-sm text-muted-foreground">{title}：暂无已存数据。</p>
    )
  return (
    <MacroChart
      title={title}
      interactive
      note={`年化名义收益率，单位 %；${points[0].date} 至 ${last.date}。`}
      rows={points.map((point) => ({ month: point.date, value: point.yield }))}
      series={[
        {
          key: 'value',
          name: title,
          tone: 'steel',
          unit: '%',
          digits: 4,
          percentile: false,
        },
      ]}
    />
  )
}

function SpreadChart({ points }: { points: TreasuryPoint[] }) {
  const [period, setPeriod] = useState<number>(TREASURY_BOLL_PERIOD)
  // Calculate full history before the interactive chart selects its visible window.
  const selected = treasuryBollingerBands(points, period)
  const last = selected[selected.length - 1]
  if (!last) return null
  return (
    <div className="space-y-3">
      <div
        className="flex items-center gap-2"
        role="group"
        aria-label="BOLL周期"
      >
        <span className="text-xs text-muted-foreground">BOLL周期</span>
        {[TREASURY_BOLL_PERIOD, 128, 256].map((value) => (
          <Button
            key={value}
            type="button"
            size="sm"
            variant={period === value ? 'default' : 'outline'}
            aria-pressed={period === value}
            onClick={() => setPeriod(value)}
          >
            {value} 日
          </Button>
        ))}
      </div>
      <MacroChart
        title={`中美10年期国债利差 · BOLL(${period}, 2)`}
        interactive
        note={`中国减美国，单位 bp。中轨为含当天的最近 ${period} 个共同有效观测的简单均线，上下轨为中轨 ± 2 倍总体标准差。高于当日上轨标红，低于当日下轨标蓝；不足 ${period} 个观测时不画轨道。拖动和缩放仅改变显示范围。`}
        rows={selected.map((point) => ({
          month: point.date,
          value: point.yield,
          mean: point.mean,
          lower: point.lower,
          upper: point.upper,
        }))}
        series={[
          {
            key: 'value',
            name: '中美10年期国债利差',
            tone: 'green',
            unit: 'bp',
            digits: 2,
            percentile: false,
            band: {
              lowerKey: 'lower',
              upperKey: 'upper',
              aboveTone: 'red',
              belowTone: 'steel',
            },
          },
          {
            key: 'mean',
            name: `中轨 · MA${period}`,
            tone: 'gold',
            unit: 'bp',
            digits: 2,
            percentile: false,
            dashed: true,
            strokeWidth: 1.5,
          },
          {
            key: 'upper',
            name: `上轨 · MA${period} + 2σ`,
            tone: 'red',
            unit: 'bp',
            digits: 2,
            percentile: false,
            strokeWidth: 1.8,
          },
          {
            key: 'lower',
            name: `下轨 · MA${period} − 2σ`,
            tone: 'steel',
            unit: 'bp',
            digits: 2,
            percentile: false,
            strokeWidth: 1.8,
          },
        ]}
      />
    </div>
  )
}

function Readout({ title, data }: { title: string; data: TreasurySeries }) {
  const latest = data.points[data.points.length - 1]
  const source =
    data.id === 'CN_10Y' ? '东方财富 · 中债国债10年' : 'FRED · DGS10'
  return (
    <Card className="p-5">
      <p className="text-sm text-muted-foreground">{title}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums">
        {latest ? `${latest.yield.toFixed(4)}%` : '—'}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        数据日期 {latest?.date ?? '待回填'} · {source}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        已存 {data.points.length.toLocaleString()} 条
        {data.historyComplete ? ' · 历史回填完成' : ' · 历史回填中'}
      </p>
      {data.lastSuccessAt && (
        <p className="mt-1 text-xs text-muted-foreground">
          最近同步{' '}
          {new Date(data.lastSuccessAt).toLocaleString('zh-CN', {
            timeZone: 'Asia/Shanghai',
          })}
          （北京时间）
        </p>
      )}
      {data.lastError && (
        <p className="mt-2 text-xs text-destructive">
          最近同步失败，当前展示已保存数据。
        </p>
      )}
    </Card>
  )
}

export function TreasuryYieldsPanel() {
  const china = useQuery({
    queryKey: ['treasury-yields', 'CN_10Y'],
    queryFn: ({ signal }) => fetchTreasuryYields('CN_10Y', signal),
    staleTime: 60_000,
    refetchInterval: 60_000,
  })
  const us = useQuery({
    queryKey: ['treasury-yields', 'US_10Y'],
    queryFn: ({ signal }) => fetchTreasuryYields('US_10Y', signal),
    staleTime: 60_000,
    refetchInterval: 60_000,
  })
  const spread =
    china.data && us.data
      ? treasurySpread(china.data.points, us.data.points)
      : []
  return (
    <section
      id="macro-rates"
      className="scroll-mt-20 space-y-4"
      aria-labelledby="macro-rates-title"
    >
      <h3 id="macro-rates-title" className="text-sm font-medium">
        中美10年期国债收益率
      </h3>
      <p className="text-xs leading-5 text-muted-foreground">
        每日北京时间 09:00、19:00
        检查更新。两国发布时间与交易日不同，以各自数据日期为准。
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {[
          { title: '中国10年', query: china },
          { title: '美国10年', query: us },
        ].map(({ title, query }) => (
          <div key={title}>
            {query.data ? (
              <Readout title={title} data={query.data} />
            ) : (
              <p className="text-sm text-muted-foreground">
                {query.isPending
                  ? `${title}读取中…`
                  : `${title}：${query.error?.message ?? '暂无数据'}`}
              </p>
            )}
            {query.data && query.isError && (
              <p className="mt-2 text-xs text-destructive">
                刷新失败，暂时展示上次读取的数据。
              </p>
            )}
          </div>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        {china.data && (
          <Card>
            <YieldChart
              title="中国10年期国债收益率"
              points={china.data.points}
            />
          </Card>
        )}
        {us.data && (
          <Card>
            <YieldChart title="美国10年期国债收益率" points={us.data.points} />
          </Card>
        )}
      </div>
      {spread.length > 0 && (
        <Card>
          <SpreadChart points={spread} />
        </Card>
      )}
    </section>
  )
}
