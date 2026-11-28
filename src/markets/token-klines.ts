import type { KLineData, Period } from 'klinecharts'

export const TOKEN_INTERVALS = [
  { id: '1h', label: '1小时', period: { span: 1, type: 'hour' } },
  { id: '4h', label: '4小时', period: { span: 4, type: 'hour' } },
  { id: '8h', label: '8小时', period: { span: 8, type: 'hour' } },
  { id: '24h', label: '24小时', period: { span: 24, type: 'hour' } },
] as const satisfies ReadonlyArray<{
  id: string
  label: string
  period: Period
}>

export type TokenInterval = (typeof TOKEN_INTERVALS)[number]['id']

export type TokenKlineSeries = {
  symbol: string
  name: string
  interval: TokenInterval
  bars: KLineData[]
}

type TokenKlineResponse = {
  code?: number
  message?: string
  data?: {
    symbol?: string
    name?: string
    interval?: string
    bars?: Array<{
      open_time?: string
      open?: string
      high?: string
      low?: string
      close?: string
      volume?: string
      quote_volume?: string
    }>
  }
}

export function tokenInterval(id: TokenInterval) {
  const found = TOKEN_INTERVALS.find((item) => item.id === id)
  if (!found) throw new Error(`unknown interval ${id}`)
  return found
}

export function tokenKlineUrl(
  symbol: string,
  interval: TokenInterval,
  limit = 500
) {
  const params = new URLSearchParams({
    symbol,
    interval,
    limit: String(limit),
  })
  return `/api/value/v1/value/token-klines?${params}`
}

export function barsFromTokenKlines(payload: TokenKlineResponse): KLineData[] {
  const bars = (payload.data?.bars ?? [])
    .map((bar): KLineData | null => {
      const timestamp = Date.parse(bar.open_time ?? '')
      const open = Number(bar.open)
      const high = Number(bar.high)
      const low = Number(bar.low)
      const close = Number(bar.close)
      const volume = Number(bar.volume)
      const turnover = Number(bar.quote_volume)
      if (
        !Number.isFinite(timestamp) ||
        [open, high, low, close].some((value) => !Number.isFinite(value))
      ) {
        return null
      }
      return {
        timestamp,
        open,
        high,
        low,
        close,
        volume: Number.isFinite(volume) ? volume : undefined,
        turnover: Number.isFinite(turnover) ? turnover : undefined,
      }
    })
    .filter((bar): bar is KLineData => bar !== null)
  bars.sort((left, right) => left.timestamp - right.timestamp)
  return bars
}

export function quoteFromBars(bars: KLineData[]) {
  const last = bars[bars.length - 1]
  const previous = bars[bars.length - 2] ?? last
  if (!last || !previous) return null
  return {
    last: last.close,
    change: last.close - previous.close,
    changePct: previous.close === 0 ? 0 : last.close / previous.close - 1,
  }
}

export async function fetchTokenKlines(
  symbol: string,
  interval: TokenInterval,
  limit = 500,
  fetcher: typeof fetch = fetch
): Promise<TokenKlineSeries> {
  const response = await fetcher(tokenKlineUrl(symbol, interval, limit))
  let payload: TokenKlineResponse
  try {
    payload = (await response.json()) as TokenKlineResponse
  } catch {
    throw new Error('K 线没有读到')
  }
  if (!response.ok || payload.code !== 0) {
    throw new Error(payload.message || 'K 线没有读到')
  }
  return {
    symbol: payload.data?.symbol || symbol,
    name: payload.data?.name || symbol,
    interval,
    bars: barsFromTokenKlines(payload),
  }
}
