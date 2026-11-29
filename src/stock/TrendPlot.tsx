import { useId, useMemo } from 'react'
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { dateTicks, fmt } from './charts'

export type Trend = {
  label: string
  color: string
  values: (number | null)[]
  step?: boolean
  area?: boolean
  volume?: boolean
  dash?: boolean
  width?: number
  quiet?: boolean
  dots?: boolean
}
export type TrendMark = {
  label: string
  color: string
  values: (number | null)[]
}
export type TrendGuide = {
  y: number
  label: string
  color: string
  dash?: boolean
}
export function TrendPlot({
  days,
  lines,
  unit = '',
  height = 256,
  ariaLabel,
  group,
  percentile = false,
  hoverDate,
  onHoverDate,
  guides,
  marks,
  domain,
  detail,
  onPick,
}: {
  days: string[]
  lines: Trend[]
  unit?: string
  height?: number
  ariaLabel: string
  group?: string
  percentile?: boolean
  hoverDate?: string
  onHoverDate?: (date: string | undefined) => void
  guides?: TrendGuide[]
  marks?: TrendMark[]
  domain?: [number, number]
  detail?: (date: string) => Array<{ label: string; value: string }>
  onPick?: (date: string) => void
}) {
  const id = 'plot' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const rows = useMemo(
    () =>
      days.map((date, i) =>
        Object.fromEntries([
          ['date', date],
          ...lines.map((l, j) => ['v' + j, l.values[i]]),
          ...(marks ?? []).map((mark, j) => ['m' + j, mark.values[i]]),
        ]),
      ),
    [days, lines, marks],
  )
  const axis = useMemo(() => dateTicks(days), [days])
  const volume = lines.some((line) => line.volume)
  const quietLabels = lines.filter((line) => line.quiet).map((line) => line.label)
  return (
    <div
      className="sr-plot"
      style={{ height }}
      role="img"
      aria-label={ariaLabel}
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ComposedChart
          data={rows}
          syncId={group}
          syncMethod="value"
          margin={{ top: 9, right: 14, bottom: 1, left: 0 }}
          onClick={
            onPick
              ? (state, event) => {
                  const fromPointer = dateAtClientX(event, days)
                  if (fromPointer) {
                    onPick(fromPointer)
                    return
                  }
                  const label = (state as { activeLabel?: unknown }).activeLabel
                  if (typeof label === 'string') onPick(label)
                }
              : undefined
          }
          onMouseMove={
            onHoverDate
              ? (state) =>
                  onHoverDate(
                    typeof state.activeLabel === 'string'
                      ? state.activeLabel
                      : undefined,
                  )
              : undefined
          }
          onMouseLeave={onHoverDate ? () => onHoverDate(undefined) : undefined}
        >
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={lines[0]?.color} stopOpacity={0.2} />
              <stop
                offset="100%"
                stopColor={lines[0]?.color}
                stopOpacity={0.018}
              />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            stroke="#e5e9f0"
            strokeDasharray="3 4"
          />
          <XAxis
            dataKey="date"
            tickLine={false}
            axisLine={false}
            minTickGap={34}
            tickMargin={9}
            height={30}
            tick={{ fill: '#64748b', fontSize: 11 }}
            ticks={axis.ticks}
            tickFormatter={axis.format}
          />
          <YAxis
            yAxisId="main"
            tickLine={false}
            axisLine={false}
            width={55}
            tickMargin={7}
            domain={domain ?? (percentile ? [0, 100] : ['auto', 'auto'])}
            tickCount={5}
            tick={{ fill: '#64748b', fontSize: 11 }}
            tickFormatter={(v) =>
              Number(v).toLocaleString('zh-CN') + (unit === '%' ? '%' : '')
            }
          />
          {volume && (
            <YAxis
              yAxisId="volume"
              hide
              domain={[0, (maximum: number) => Math.max(1, maximum * 7)]}
            />
          )}
          <Tooltip
            isAnimationActive={false}
            separator="　"
            content={
              detail
                ? (props) => (
                    <DetailTooltip
                      active={props.active}
                      label={props.label}
                      payload={props.payload}
                      unit={unit}
                      detail={detail}
                      quiet={quietLabels}
                    />
                  )
                : undefined
            }
            shared
            contentStyle={{
              fontSize: 12,
              border: '1px solid #dce2eb',
              borderRadius: 7,
              padding: '8px 12px',
            }}
            cursor={{ stroke: '#98a5bd', strokeDasharray: '3 4' }}
            formatter={(value, name) => [
              fmt(Number(value), name === '成交量' ? 0 : 2) +
                (name === '成交量' ? '' : unit),
              name,
            ]}
          />
          {guides?.map((guide) => (
            <ReferenceLine
              key={guide.label}
              yAxisId="main"
              y={guide.y}
              stroke={guide.color}
              strokeDasharray={guide.dash === false ? undefined : '5 4'}
              label={{
                value: guide.label,
                position: 'insideTopLeft',
                fill: guide.color,
                fontSize: 11,
              }}
            />
          ))}
          {hoverDate && (
            <ReferenceLine
              yAxisId="main"
              x={hoverDate}
              stroke="#98a5bd"
              strokeDasharray="3 4"
            />
          )}
          {lines.map((line, i) => {
            const key = 'v' + i
            if (line.volume)
              return (
                <Bar
                  key={key}
                  yAxisId="volume"
                  dataKey={key}
                  name={line.label}
                  fill={line.color}
                  maxBarSize={8}
                  isAnimationActive={false}
                />
              )
            if (line.area)
              return (
                <Area
                  key={key}
                  yAxisId="main"
                  type="linear"
                  dataKey={key}
                  name={line.label}
                  fill={'url(#' + id + ')'}
                  stroke={line.color}
                  strokeWidth={2.2}
                  isAnimationActive={false}
                  connectNulls={false}
                  activeDot={{ r: 3 }}
                />
              )
            return (
              <Line
                key={key}
                yAxisId="main"
                type={line.step ? 'stepAfter' : 'linear'}
                dataKey={key}
                name={line.label}
                stroke={line.color}
                strokeWidth={line.width ?? 2}
                strokeDasharray={line.dash ? '5 4' : undefined}
                dot={
                  line.dots
                    ? (props: { cx?: number; cy?: number; value?: unknown }) => (
                        <MarkDot
                          cx={props.cx}
                          cy={props.cy}
                          value={props.value}
                          fill={line.color}
                        />
                      )
                    : days.length === 1
                }
                connectNulls={false}
                activeDot={line.quiet ? false : { r: 3 }}
                isAnimationActive={false}
              />
            )
          })}
          {marks?.map((mark, index) => (
            <Line
              key={mark.label}
              yAxisId="main"
              type="linear"
              dataKey={'m' + index}
              name={mark.label}
              stroke="transparent"
              strokeWidth={0}
              style={{ pointerEvents: 'none' }}
              dot={(props: { cx?: number; cy?: number; value?: unknown }) => (
                <MarkDot
                  cx={props.cx}
                  cy={props.cy}
                  value={props.value}
                  fill={mark.color}
                />
              )}
              activeDot={false}
              connectNulls={false}
              isAnimationActive={false}
              legendType="none"
            />
          ))}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

function dateAtClientX(
  event: { clientX: number; currentTarget: EventTarget | null },
  days: string[],
) {
  const node = event.currentTarget
  if (!(node instanceof Element) || days.length === 0) return
  const grid = node.querySelector('.recharts-cartesian-grid')
  const box = grid?.getBoundingClientRect()
  if (!box || box.width <= 0) return
  const ratio = (event.clientX - box.left) / box.width
  if (ratio < -0.02 || ratio > 1.02) return
  const index = Math.round(
    Math.min(1, Math.max(0, ratio)) * (days.length - 1),
  )
  return days[index]
}

function MarkDot({
  cx,
  cy,
  value,
  fill,
}: {
  cx?: number
  cy?: number
  value?: unknown
  fill: string
}) {
  if (
    cx == null ||
    cy == null ||
    value == null ||
    !Number.isFinite(Number(value))
  )
    return null
  return <circle cx={cx} cy={cy} r={3.5} fill={fill} pointerEvents="none" />
}

function DetailTooltip({
  active,
  label,
  payload,
  unit,
  detail,
  quiet = [],
}: {
  active?: boolean
  label?: string | number
  payload?: ReadonlyArray<{
    name?: unknown
    value?: unknown
    dataKey?: unknown
    color?: string
  }>
  unit: string
  detail: (date: string) => Array<{ label: string; value: string }>
  quiet?: string[]
}) {
  const date = typeof label === 'string' ? label : ''
  if (!active || !date) return null
  const rows = (payload ?? []).filter(
    (item) =>
      item.value != null &&
      Number.isFinite(Number(item.value)) &&
      !String(item.dataKey ?? '').startsWith('m') &&
      !quiet.includes(String(item.name ?? '')),
  )
  return (
    <div className="sr-tip">
      <b>{date}</b>
      {rows.map((item) => (
        <div key={String(item.name)}>
          {String(item.name)}　
          {fmt(Number(item.value), item.name === '成交量' ? 0 : 2)}
          {item.name === '成交量' ? '' : unit}
        </div>
      ))}
      {detail(date).map((item) => (
        <div key={item.label}>
          {item.label}　{item.value}
        </div>
      ))}
    </div>
  )
}
