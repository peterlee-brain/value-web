export const periods = [
  ['1M', 1],
  ['3M', 3],
  ['6M', 6],
  ['1Y', 12],
  ['3Y', 36],
  ['5Y', 60],
  ['全部', 0],
] as const

export const indigo = '#4f46e5'
export const teal = '#0891b2'
export const blue = '#2563eb'
export const dateOf = (timestamp: number) =>
  new Date(timestamp).toISOString().slice(0, 10)
export const fmt = (value: number | null | undefined, digits = 2) =>
  value == null || !Number.isFinite(value)
    ? '—'
    : value.toLocaleString('zh-CN', {
        maximumFractionDigits: digits,
        minimumFractionDigits: digits,
      })

export function recentCount(days: string[], months: number) {
  const last = days.at(-1)
  if (!last || months <= 0) return Math.max(days.length, 1)
  const start = periodStart(last, months)
  const index = days.findIndex((day) => day >= start)
  if (index < 0) return Math.max(days.length, 1)
  return Math.max(days.length - index, 1)
}

export function periodStart(end: string, months: number) {
  if (!end || !months) return ''
  const date = new Date(end + 'T00:00:00Z')
  const day = date.getUTCDate()
  date.setUTCDate(1)
  date.setUTCMonth(date.getUTCMonth() - months)
  const last = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate()
  date.setUTCDate(Math.min(day, last))
  return dateOf(date.getTime())
}

// Bound work inside Recharts and use at most one label for each visible month or year.
export function dateTicks(days: string[]) {
  const first = days[0]
  const last = days.at(-1)
  const span =
    first && last ? (Date.parse(last) - Date.parse(first)) / 86_400_000 : 0
  const precision = span > 730 ? 'year' : span > 95 ? 'month' : 'day'
  const length = precision === 'year' ? 4 : precision === 'month' ? 7 : 10
  const candidates = days.filter(
    (day, i) =>
      i === 0 || day.slice(0, length) !== days[i - 1].slice(0, length),
  )
  const maxTicks = 10
  const ticks =
    candidates.length <= maxTicks
      ? candidates
      : Array.from(
          { length: maxTicks },
          (_, i) =>
            candidates[
              Math.round((i * (candidates.length - 1)) / (maxTicks - 1))
            ],
        )
  function format(day: string) {
    if (precision === 'year') return day.slice(0, 4)
    if (precision === 'month') return day.slice(2, 7).replace('-', '/')
    return day.slice(5).replace('-', '/')
  }
  return { ticks, format }
}
