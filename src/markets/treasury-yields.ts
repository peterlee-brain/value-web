export type TreasurySeriesId = 'CN_10Y' | 'US_10Y'
export type TreasuryPoint = { date: string; yield: number }
export type TreasurySeries = {
  id: TreasurySeriesId
  source: string
  sourceUrl: string
  points: TreasuryPoint[]
  historyComplete: boolean
  lastSuccessAt: string
  lastError: string
}

type Payload = {
  code?: number
  message?: string
  data?: {
    series_id?: string
    unit?: string
    source?: string
    source_url?: string
    points?: Array<{ date?: string; yield_percent?: unknown }>
    sync?: {
      history_complete?: boolean
      last_success_at?: string
      last_error?: string
    }
  }
}

export function parseTreasuryYields(
  payload: Payload,
  id: TreasurySeriesId
): TreasurySeries {
  const data = payload.data
  if (
    payload.code !== 0 ||
    data?.series_id !== id ||
    data.unit !== 'percent' ||
    !Array.isArray(data.points)
  ) {
    throw new Error(payload.message || '国债收益率数据格式不正确')
  }
  const seen = new Set<string>()
  const points = data.points
    .map((point) => {
      const date = point.date ?? ''
      const raw = point.yield_percent
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        typeof raw !== 'string' ||
        !/^-?\d+(\.\d+)?$/.test(raw) ||
        !Number.isFinite(Number(raw)) ||
        seen.has(date)
      ) {
        throw new Error('国债收益率存在无效或重复观测')
      }
      seen.add(date)
      return { date, yield: Number(raw) }
    })
    .sort((a, b) => a.date.localeCompare(b.date))
  return {
    id,
    source: data.source ?? '',
    sourceUrl: data.source_url ?? '',
    points,
    historyComplete: data.sync?.history_complete ?? false,
    lastSuccessAt: data.sync?.last_success_at ?? '',
    lastError: data.sync?.last_error ?? '',
  }
}

export async function fetchTreasuryYields(
  id: TreasurySeriesId,
  signal?: AbortSignal
) {
  const response = await fetch(
    `/api/value/v1/value/treasury-yields?series_id=${id}`,
    { signal }
  )
  if (!response.ok) throw new Error(`国债收益率读取失败（${response.status}）`)
  return parseTreasuryYields((await response.json()) as Payload, id)
}

export function treasurySpread(
  china: TreasuryPoint[],
  us: TreasuryPoint[]
): TreasuryPoint[] {
  const byDate = new Map(us.map((point) => [point.date, point.yield]))
  return china.flatMap((point) => {
    const value = byDate.get(point.date)
    return value === undefined
      ? []
      : [
          {
            date: point.date,
            yield: Math.round((point.yield - value) * 100 * 10000) / 10000,
          },
        ]
  })
}

export function treasuryWindow<T extends TreasuryPoint>(
  points: T[],
  years: number
): T[] {
  const last = points[points.length - 1]
  if (!last || years === 0) return points
  const cutoff = new Date(`${last.date}T00:00:00Z`)
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - years)
  const firstDate = cutoff.toISOString().slice(0, 10)
  return points.filter((point) => point.date >= firstDate)
}

export const TREASURY_BOLL_PERIOD = 32

export type TreasuryBollingerPoint = TreasuryPoint & {
  mean: number | null
  standardDeviation: number | null
  lower: number | null
  upper: number | null
}

export function treasuryBollingerBands(
  points: TreasuryPoint[],
  period: number = TREASURY_BOLL_PERIOD
): TreasuryBollingerPoint[] {
  return points.map((point, index) => {
    // Calculate on complete history before applying any display date range.
    const stats =
      index + 1 >= period
        ? treasurySpreadStatistics(points.slice(index + 1 - period, index + 1))
        : null
    return {
      ...point,
      mean: stats?.mean ?? null,
      standardDeviation: stats?.standardDeviation ?? null,
      lower: stats?.lower ?? null,
      upper: stats?.upper ?? null,
    }
  })
}

export function treasurySpreadStatistics(points: TreasuryPoint[]) {
  if (points.length < 2) return null

  // Welford's algorithm keeps variance stable for spreads near a fixed level.
  let mean = 0
  let squaredDeviations = 0
  points.forEach((point, index) => {
    const delta = point.yield - mean
    mean += delta / (index + 1)
    squaredDeviations += delta * (point.yield - mean)
  })
  // Describe the full selected historical population, using N as divisor.
  const standardDeviation = Math.sqrt(
    Math.max(0, squaredDeviations / points.length)
  )
  return {
    count: points.length,
    mean,
    standardDeviation,
    lower: mean - 2 * standardDeviation,
    upper: mean + 2 * standardDeviation,
  }
}
