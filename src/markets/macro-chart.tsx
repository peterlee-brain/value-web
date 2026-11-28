import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  usePlotArea,
  useXAxisScale,
  useYAxisScale,
  type XAxisTickContentProps,
} from 'recharts'
import { useTheme } from './chart-theme'
import { Button } from '@/components/ui/button'
import { formatMacro } from './macro-data'
import { useChartViewport } from './use-chart-viewport'

type MacroPoint = Record<string, string | number | null>

export type MacroTone = 'steel' | 'gold' | 'green' | 'plum' | 'red'

type SeriesBand = {
  lowerKey: string
  upperKey: string
  aboveTone: MacroTone
  belowTone: MacroTone
}

export type MacroSeriesSpec = {
  key: string
  name: string
  tone: MacroTone
  unit: string
  digits?: number
  axis?: 'left' | 'right'
  kind?: 'line' | 'bar'
  percentile?: boolean
  dashed?: boolean
  strokeWidth?: number
  band?: SeriesBand
}

const tones = {
  light: {
    steel: '#2a6f97',
    gold: '#8d6a12',
    green: '#1c7a46',
    plum: '#8a4d6e',
    red: '#c64541',
  },
  dark: {
    steel: '#7eb6d9',
    gold: '#e2b34a',
    green: '#5dcca0',
    plum: '#e3a0c4',
    red: '#f58b82',
  },
} as const

function bandPosition(item: MacroSeriesSpec, row: MacroPoint) {
  if (!item.band) return null
  const value = row[item.key]
  const upper = row[item.band.upperKey]
  const lower = row[item.band.lowerKey]
  if (
    typeof value !== 'number' ||
    typeof upper !== 'number' ||
    typeof lower !== 'number'
  )
    return null
  if (value > upper) return 'above'
  if (value < lower) return 'below'
  return null
}

function seriesTone(item: MacroSeriesSpec, row: MacroPoint): MacroTone {
  const position = bandPosition(item, row)
  if (position === 'above') return item.band!.aboveTone
  if (position === 'below') return item.band!.belowTone
  return item.tone
}

function BandRegions({
  id,
  item,
  rows,
  xKey,
  palette,
  dark,
}: {
  id: string
  item: MacroSeriesSpec & { band: SeriesBand }
  rows: MacroPoint[]
  xKey: string
  palette: Record<MacroTone, string>
  dark: boolean
}) {
  const area = usePlotArea()
  const xScale = useXAxisScale()
  const yScale = useYAxisScale(item.axis ?? 'left')
  if (!area || !xScale || !yScale) return null
  const points = rows.flatMap((row) => {
    const upper = row[item.band.upperKey]
    const lower = row[item.band.lowerKey]
    if (typeof upper !== 'number' || typeof lower !== 'number') return []
    const x = xScale(row[xKey], { position: 'middle' })
    const upperY = yScale(upper)
    const lowerY = yScale(lower)
    return x == null || upperY == null || lowerY == null
      ? []
      : [{ x, upperY, lowerY }]
  })
  const first = points[0]
  const last = points[points.length - 1]
  const upper = points.map((point) => `${point.x},${point.upperY}`).join(' ')
  const lower = points.map((point) => `${point.x},${point.lowerY}`).join(' ')
  const reverseUpper = [...points]
    .reverse()
    .map((point) => `${point.x},${point.upperY}`)
    .join(' ')
  const reverseLower = [...points]
    .reverse()
    .map((point) => `${point.x},${point.lowerY}`)
    .join(' ')
  // Clip the spread against the rolling boundary curves, not fixed horizontal levels.
  return (
    <>
      <defs>
        <clipPath id={`${id}-above`}>
          {first && last ? (
            <polygon
              points={`${first.x},${area.y} ${last.x},${area.y} ${reverseUpper}`}
            />
          ) : null}
        </clipPath>
        <clipPath id={`${id}-below`}>
          {first && last ? (
            <polygon
              points={`${lower} ${last.x},${area.y + area.height} ${first.x},${area.y + area.height}`}
            />
          ) : null}
        </clipPath>
      </defs>
      {points.length > 1 ? (
        <polygon
          data-boll-band="true"
          points={`${upper} ${reverseLower}`}
          fill={palette[item.band.belowTone]}
          fillOpacity={dark ? 0.12 : 0.07}
          stroke="none"
        />
      ) : null}
    </>
  )
}

function percentileOf(rows: MacroPoint[], key: string) {
  const values = rows
    .filter((row) => row[key] != null)
    .map((row) => Number(row[key]))
  const latest = values[values.length - 1]
  const rank = values.filter((value) => value <= latest).length
  return Math.round((rank / values.length) * 100)
}

function niceStep(span: number) {
  const rough = span / 4
  const pow = 10 ** Math.floor(Math.log10(Math.max(rough, 1e-6)))
  const err = rough / pow
  if (err >= 7.5) return 10 * pow
  if (err >= 3) return 5 * pow
  if (err >= 1.5) return 2 * pow
  return pow
}

function extent(rows: MacroPoint[], keys: string[], reference?: number) {
  const values = rows.flatMap((row) =>
    keys
      .filter((key) => row[key] != null)
      .map((key) => Number(row[key]))
      .filter((value) => Number.isFinite(value)),
  )
  if (reference != null) values.push(reference)
  const low = Math.min(...values)
  const high = Math.max(...values)
  const step = niceStep(Math.max(high - low, 0.01))
  const min = Math.floor((low - step * 0.15) / step) * step
  const max = Math.ceil((high + step * 0.15) / step) * step
  return { min, max: max === min ? min + step : max, step }
}

function scaleTicks(min: number, max: number, step: number) {
  const count = Math.max(1, Math.round((max - min) / step))
  return Array.from({ length: count + 1 }, (_, index) =>
    Number((min + index * step).toFixed(6)),
  )
}

function axisTick(value: number, step: number) {
  const digits = step >= 1 ? 0 : step >= 0.1 ? 1 : 2
  return value.toFixed(digits)
}

function DateTick({
  x = 0,
  y = 0,
  payload,
  fill,
  anchor,
}: {
  x?: number
  y?: number
  payload?: { value?: string }
  fill: string
  anchor: 'start' | 'middle' | 'end'
}) {
  return (
    <text x={x} y={y} dy={12} fill={fill} fontSize={11} textAnchor={anchor}>
      {shortLabel(String(payload?.value ?? ''))}
    </text>
  )
}

function shortLabel(label: string) {
  return label.slice(2)
}

function axisTicks(labels: string[], width: number) {
  const count = Math.max(2, Math.min(labels.length, Math.floor(width / 76)))
  if (count >= labels.length) return labels
  const marks: string[] = []
  for (let index = 0; index < count; index += 1) {
    const at = Math.round((index * (labels.length - 1)) / (count - 1))
    const label = labels[at]
    if (marks[marks.length - 1] !== label) marks.push(label)
  }
  return marks
}

function axisUnit(series: MacroSeriesSpec[], axis: 'left' | 'right') {
  const units = [
    ...new Set(
      series
        .filter((item) => (item.axis ?? 'left') === axis)
        .map((item) => item.unit)
        .filter(Boolean),
    ),
  ]
  return units.length === 1 ? units[0] : ''
}

export function MacroChart({
  title,
  note,
  rows: allRows,
  xKey = 'month',
  reference,
  series,
  interactive = false,
}: {
  title: string
  note?: string
  rows: MacroPoint[]
  xKey?: string
  reference?: number
  series: MacroSeriesSpec[]
  interactive?: boolean
}) {
  const { resolvedTheme } = useTheme()
  const bandId = useId()
  const dark = resolvedTheme === 'dark'
  const palette = tones[dark ? 'dark' : 'light']
  const tick = dark ? '#a1a1aa' : '#71717a'
  const grid = dark ? 'rgba(255,255,255,0.12)' : 'rgba(24,24,27,0.10)'
  const leftKeys = series
    .filter((item) => (item.axis ?? 'left') === 'left')
    .map((item) => item.key)
  const rightKeys = series
    .filter((item) => item.axis === 'right')
    .map((item) => item.key)
  const plotRef = useRef<HTMLDivElement>(null)
  const labels = useMemo(
    () => allRows.map((row) => String(row[xKey])),
    [allRows, xKey],
  )
  const viewport = useChartViewport({
    labels,
    enabled: interactive,
    host: plotRef,
    rightInset: rightKeys.length ? 52 : 8,
  })
  const rows = interactive
    ? allRows.slice(viewport.range.from, viewport.range.to)
    : allRows
  const left = extent(rows, leftKeys, reference)
  const right = rightKeys.length ? extent(rows, rightKeys) : null
  const [plotWidth, setPlotWidth] = useState(640)

  useEffect(() => {
    const el = plotRef.current
    if (!el) return
    const update = () => setPlotWidth(el.clientWidth)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const lastLabel = String(rows[rows.length - 1][xKey])
  const dateTicks = axisTicks(
    rows.map((row) => String(row[xKey])),
    Math.max(160, plotWidth - (rightKeys.length ? 104 : 56)),
  )
  const leftUnit = axisUnit(series, 'left')
  const rightUnit = axisUnit(series, 'right')

  return (
    <article className="min-w-0" aria-label={title}>
      <h4 className="text-sm font-medium">{title}</h4>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {series.map((item) => {
          const raw = rows[rows.length - 1][item.key]
          const latest = raw == null ? null : Number(raw)
          const showRank = item.percentile !== false
          return (
            <li key={item.key} className="flex items-baseline gap-1.5 text-xs">
              <span
                className="size-1.5 shrink-0 translate-y-[-1px] rounded-full"
                style={{ backgroundColor: palette[item.tone] }}
              />
              <span className="text-muted-foreground">{item.name}</span>
              <span className="tabular-nums">
                {latest == null
                  ? '—'
                  : formatMacro(latest, item.digits ?? 1, item.unit)}
              </span>
              {showRank && latest != null ? (
                <span className="text-muted-foreground tabular-nums">
                  {percentileOf(rows, item.key)}% 分位
                </span>
              ) : null}
            </li>
          )
        })}
      </ul>
      {interactive ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span aria-label="当前显示区间" className="tabular-nums">
            {String(rows[0][xKey])} 至 {lastLabel} · {rows.length} /{' '}
            {allRows.length.toLocaleString()} 个观测
          </span>
          <div
            role="group"
            aria-label="图表视图"
            className="flex items-center gap-1"
          >
            <Button
              size="sm"
              variant="ghost"
              type="button"
              aria-label="缩小图表"
              className="rounded px-2 py-1 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => viewport.zoom(1.25)}
            >
              缩小
            </Button>
            <Button
              size="sm"
              variant="ghost"
              type="button"
              aria-label="放大图表"
              className="rounded px-2 py-1 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => viewport.zoom(0.8)}
            >
              放大
            </Button>
            <Button
              size="sm"
              variant="ghost"
              type="button"
              className="rounded px-2 py-1 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
              onClick={viewport.reset}
            >
              回到最新
            </Button>
          </div>
        </div>
      ) : null}
      {leftUnit || rightUnit ? (
        <div className="mt-3 flex justify-between text-[11px] text-muted-foreground">
          <span>{leftUnit}</span>
          <span>{rightUnit}</span>
        </div>
      ) : null}
      <div
        ref={plotRef}
        className={`${interactive ? `h-72 touch-pan-y select-none ${viewport.dragging ? 'cursor-grabbing' : 'cursor-grab'}` : 'h-52'} w-full min-w-0 tabular-nums ${leftUnit || rightUnit ? '' : 'mt-3'}`}
        role={interactive ? 'group' : undefined}
        aria-label={interactive ? `${title}交互图表` : undefined}
        tabIndex={interactive ? 0 : undefined}
        {...viewport.handlers}
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={rows}
            margin={{ top: 8, right: right ? 4 : 8, left: 0, bottom: 0 }}
          >
            {series.map((item) =>
              item.band ? (
                <BandRegions
                  key={item.key}
                  id={`${bandId}-${item.key}`}
                  item={{ ...item, band: item.band }}
                  rows={rows}
                  xKey={xKey}
                  palette={palette}
                  dark={dark}
                />
              ) : null,
            )}
            <CartesianGrid vertical={false} stroke={grid} />
            <XAxis
              dataKey={xKey}
              ticks={dateTicks}
              tickLine={false}
              axisLine={false}
              tickMargin={6}
              interval={0}
              tick={(props: XAxisTickContentProps) => {
                const value = String(props.payload?.value ?? '')
                const anchor =
                  value === dateTicks[0]
                    ? 'start'
                    : value === dateTicks[dateTicks.length - 1]
                      ? 'end'
                      : 'middle'
                return (
                  <DateTick
                    x={Number(props.x)}
                    y={Number(props.y)}
                    payload={{ value }}
                    fill={tick}
                    anchor={anchor}
                  />
                )
              }}
            />
            <YAxis
              yAxisId="left"
              domain={[left.min, left.max]}
              ticks={scaleTicks(left.min, left.max, left.step)}
              tickFormatter={(value: number) => axisTick(value, left.step)}
              tick={{ fontSize: 11, fill: tick }}
              tickLine={false}
              axisLine={false}
              width={48}
              interval={0}
            />
            {right ? (
              <YAxis
                yAxisId="right"
                orientation="right"
                domain={[right.min, right.max]}
                ticks={scaleTicks(right.min, right.max, right.step)}
                tickFormatter={(value: number) => axisTick(value, right.step)}
                tick={{ fontSize: 11, fill: tick }}
                tickLine={false}
                axisLine={false}
                width={48}
                interval={0}
              />
            ) : null}
            <Tooltip
              active={viewport.dragging ? false : undefined}
              contentStyle={{
                backgroundColor: 'var(--popover)',
                border: '1px solid var(--border)',
                borderRadius: 0,
                fontSize: 12,
                color: 'var(--foreground)',
              }}
              labelStyle={{ color: 'var(--muted-foreground)' }}
              formatter={(value, name) => {
                const spec = series.find((item) => item.name === name)
                const numeric =
                  typeof value === 'number' ? value : Number(value)
                return [
                  formatMacro(numeric, spec?.digits ?? 1, spec?.unit ?? ''),
                  name,
                ]
              }}
            />
            {reference != null ? (
              <ReferenceLine
                yAxisId="left"
                y={reference}
                stroke={tick}
                strokeDasharray="4 3"
              />
            ) : null}
            {series.map((item) => {
              const color = palette[item.tone]
              const axis = item.axis ?? 'left'
              if (item.kind === 'bar') {
                return (
                  <Bar
                    key={item.key}
                    yAxisId={axis}
                    dataKey={item.key}
                    name={item.name}
                    fill={color}
                    maxBarSize={12}
                    isAnimationActive={false}
                  />
                )
              }
              return (
                <Fragment key={item.key}>
                  <Line
                    yAxisId={axis}
                    dataKey={item.key}
                    name={item.name}
                    stroke={color}
                    strokeWidth={item.strokeWidth ?? (item.dashed ? 1.25 : 1.6)}
                    strokeDasharray={item.dashed ? '4 3' : undefined}
                    dot={
                      item.band
                        ? ({ cx, cy, payload }) => {
                            const position = bandPosition(item, payload)
                            return position ? (
                              <circle
                                cx={cx}
                                cy={cy}
                                r={2.5}
                                fill={palette[seriesTone(item, payload)]}
                                stroke="none"
                                data-band-position={position}
                                data-date={payload[xKey]}
                              />
                            ) : null
                          }
                        : false
                    }
                    activeDot={
                      item.band
                        ? ({ cx, cy, payload }) => (
                            <circle
                              cx={cx}
                              cy={cy}
                              r={4}
                              fill={palette[seriesTone(item, payload)]}
                              stroke="var(--background)"
                            />
                          )
                        : undefined
                    }
                    isAnimationActive={false}
                    type="linear"
                  />
                  {item.band
                    ? (['above', 'below'] as const).map((position) => (
                        <Line
                          key={position}
                          yAxisId={axis}
                          dataKey={item.key}
                          stroke={
                            palette[
                              position === 'above'
                                ? item.band!.aboveTone
                                : item.band!.belowTone
                            ]
                          }
                          strokeWidth={item.strokeWidth ?? 1.6}
                          style={{
                            clipPath: `url(#${bandId}-${item.key}-${position})`,
                          }}
                          dot={false}
                          activeDot={false}
                          tooltipType="none"
                          legendType="none"
                          isAnimationActive={false}
                          type="linear"
                        />
                      ))
                    : null}
                </Fragment>
              )
            })}
            {series.map((item) =>
              item.dashed || rows[rows.length - 1][item.key] == null ? null : (
                <ReferenceDot
                  key={`${item.key}-last`}
                  x={lastLabel}
                  y={Number(rows[rows.length - 1][item.key])}
                  yAxisId={item.axis ?? 'left'}
                  r={2.5}
                  fill={palette[seriesTone(item, rows[rows.length - 1])]}
                  stroke="none"
                />
              ),
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {interactive ? (
        <p className="mt-2 text-xs text-muted-foreground">
          左右拖动浏览历史 · 滚轮缩放 · 双击回到最新（键盘：← → 平移，+ − 缩放）
        </p>
      ) : null}
      {note ? (
        <p className="mt-2 text-xs leading-5 text-muted-foreground">{note}</p>
      ) : null}
    </article>
  )
}
