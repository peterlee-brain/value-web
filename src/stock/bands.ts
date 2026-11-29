export type BandPoint = {
  ma: number | null
  upper: number | null
  lower: number | null
}

export function percentileRanks(
  values: Array<number | null | undefined>,
): Array<number | null> {
  const sample = values
    .filter(
      (value): value is number =>
        value != null && Number.isFinite(value) && value > 0,
    )
    .sort((left, right) => left - right)
  if (sample.length < 20) return values.map(() => null)
  return values.map((value) => {
    if (value == null || !Number.isFinite(value) || value <= 0) return null
    let low = 0
    let high = sample.length
    while (low < high) {
      const mid = (low + high) >> 1
      if (sample[mid] < value) low = mid + 1
      else high = mid
    }
    const less = low
    high = sample.length
    while (low < high) {
      const mid = (low + high) >> 1
      if (sample[mid] <= value) low = mid + 1
      else high = mid
    }
    return (100 * (less + (low - less) / 2)) / sample.length
  })
}

export function quantile(
  values: Array<number | null | undefined>,
  ratio: number,
  positiveOnly = true,
): number | null {
  const sorted = values
    .filter(
      (value): value is number =>
        value != null &&
        Number.isFinite(value) &&
        (!positiveOnly || value > 0),
    )
    .sort((left, right) => left - right)
  if (sorted.length < 20) return null
  const position = (sorted.length - 1) * ratio
  const lower = Math.floor(position)
  const upper = Math.ceil(position)
  if (lower === upper) return sorted[lower]
  return sorted[lower] * (upper - position) + sorted[upper] * (position - lower)
}

// Population standard deviation, matching the usual Bollinger calculation.
export function bollinger(
  values: Array<number | null>,
  period = 64,
  width = 2,
): BandPoint[] {
  return values.map((_, index) => {
    if (index + 1 < period) return { ma: null, upper: null, lower: null }
    const window = values.slice(index + 1 - period, index + 1)
    if (window.some((value) => value == null || !Number.isFinite(value)))
      return { ma: null, upper: null, lower: null }
    const samples = window as number[]
    const ma = samples.reduce((sum, value) => sum + value, 0) / period
    const variance =
      samples.reduce((sum, value) => sum + (value - ma) ** 2, 0) / period
    const deviation = Math.sqrt(variance)
    return {
      ma,
      upper: ma + width * deviation,
      lower: ma - width * deviation,
    }
  })
}
