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
}) {
  const id = 'plot' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const rows = useMemo(
    () =>
      days.map((date, i) =>
        Object.fromEntries([
          ['date', date],
          ...lines.map((l, j) => ['v' + j, l.values[i]]),
        ]),
      ),
    [days, lines],
  )
  const axis = useMemo(() => dateTicks(days), [days])
  const volume = lines.some((line) => line.volume)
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
            domain={percentile ? [0, 100] : ['auto', 'auto']}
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
                strokeWidth={2}
                dot={days.length === 1}
                connectNulls={false}
                activeDot={{ r: 3 }}
                isAnimationActive={false}
              />
            )
          })}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
