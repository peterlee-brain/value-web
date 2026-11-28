export type StockBar = {
  timestamp: number
  open: number
  high: number
  low: number
  close: number
  volume?: number
}

export const MOUTAI_SECURITY_ID = '600519.XSHG'

export type StockQuote = {
  last: number
  previous: number | null
  change: number | null
  changePct: number | null
  count: number
  date: string
}

export type StockAdjustment = 'qfq' | 'none'
class KlineUnavailableError extends Error {}

type KlineResponse = {
  code?: number
  message?: string
  reason?: string
  data?: {
    security_id?: string
    adjustment?: string
    bars?: Array<{
      date?: string
      open?: string
      high?: string
      low?: string
      close?: string
      volume?: string
    }>
  }
}

export function stockKlineRequest(
  securityId: string,
  adjustment: StockAdjustment = 'qfq',
) {
  return {
    url: '/api/value/v1/value/klines',
    body: { security_id: securityId, adjustment },
  }
}

export function barsFromKlines(payload: KlineResponse): StockBar[] {
  const bars = (payload.data?.bars ?? [])
    .map((bar): StockBar | null => {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(bar.date ?? '')
      if (!match) return null
      const timestamp = Date.UTC(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]),
      )
      if (new Date(timestamp).toISOString().slice(0, 10) !== bar.date)
        return null
      if (
        [bar.open, bar.high, bar.low, bar.close].some(
          (value) => value == null || value.trim() === '',
        )
      )
        return null
      const open = Number(bar.open)
      const high = Number(bar.high)
      const low = Number(bar.low)
      const close = Number(bar.close)
      const volume = bar.volume?.trim() ? Number(bar.volume) : NaN
      if ([open, high, low, close].some((value) => !Number.isFinite(value))) {
        return null
      }
      return {
        timestamp,
        open,
        high,
        low,
        close,
        volume: Number.isFinite(volume) && volume >= 0 ? volume : undefined,
      }
    })
    .filter((bar): bar is StockBar => bar !== null)
  bars.sort((left, right) => left.timestamp - right.timestamp)
  return bars
}

export function quoteFromBars(bars: StockBar[]): StockQuote | null {
  const last = bars[bars.length - 1]
  const previous = bars[bars.length - 2]
  if (!last) return null
  return {
    last: last.close,
    previous: previous?.close ?? null,
    change: previous ? last.close - previous.close : null,
    changePct:
      previous && previous.close > 0 ? last.close / previous.close - 1 : null,
    count: bars.length,
    date: new Date(last.timestamp).toISOString().slice(0, 10),
  }
}

export async function fetchStockKlines(
  securityId: string,
  signal?: AbortSignal,
  fetcher: typeof fetch = fetch,
  adjustment: StockAdjustment = 'qfq',
) {
  const request = stockKlineRequest(securityId, adjustment)
  const response = await fetcher(request.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request.body),
    signal,
  })
  let payload: KlineResponse
  try {
    payload = (await response.json()) as KlineResponse
  } catch {
    throw new Error('K 线没有读到')
  }
  if (
    (!response.ok || payload.code !== 0) &&
    payload.reason === 'DATA_UNAVAILABLE'
  )
    throw new KlineUnavailableError('复权数据暂不可用')
  if (
    !response.ok ||
    payload.code !== 0 ||
    payload.data?.adjustment !== adjustment
  ) {
    throw new Error(payload.message || 'K 线没有读到')
  }
  if (payload.data.security_id !== securityId)
    throw new Error('K 线返回的股票与所选股票不一致')
  if (!Array.isArray(payload.data.bars)) throw new Error('K 线数据格式不正确')
  const bars = barsFromKlines(payload)
  if (
    bars.length !== payload.data.bars.length ||
    new Set(bars.map((bar) => bar.timestamp)).size !== bars.length
  )
    throw new Error('K 线含无效或重复交易日')
  const quote = quoteFromBars(bars)
  if (quote && adjustment === 'none') {
    quote.change = null
    quote.changePct = null
  }
  return { bars, quote, adjustment }
}

export function stockKlineQueryOptions(securityId: string) {
  return {
    queryKey: ['stock-klines', securityId, 'prefer-qfq'] as const,
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      try {
        return await fetchStockKlines(securityId, signal)
      } catch (error) {
        if (!(error instanceof KlineUnavailableError) || signal.aborted)
          throw error
        return fetchStockKlines(securityId, signal, fetch, 'none')
      }
    },
    staleTime: 60_000,
    retry: 1,
  }
}
