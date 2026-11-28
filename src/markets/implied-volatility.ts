export const IMPLIED_VOL_LIMIT = 720

export type ImpliedVolCurrency = 'BTC' | 'ETH'

export type ImpliedVolBar = {
  timestamp: number
  open: number
  high: number
  low: number
  close: number
}

type ImpliedVolResponse = {
  code?: number
  message?: string
  data?: {
    currency?: string
    source?: string
    bars?: Array<{
      hour?: string
      open?: number
      high?: number
      low?: number
      close?: number
    }>
  }
}

export function impliedVolUrl(
  currency: ImpliedVolCurrency,
  limit = IMPLIED_VOL_LIMIT
) {
  const params = new URLSearchParams({
    currency,
    limit: String(limit),
  })
  return `/api/value/v1/value/implied-volatility?${params}`
}

export function barsFromImpliedVolatility(
  payload: ImpliedVolResponse
): ImpliedVolBar[] {
  const bars = (payload.data?.bars ?? []).flatMap((bar) => {
    const timestamp = Date.parse(bar.hour ?? '')
    const open = Number(bar.open)
    const high = Number(bar.high)
    const low = Number(bar.low)
    const close = Number(bar.close)
    if (
      !Number.isFinite(timestamp) ||
      [open, high, low, close].some((value) => !Number.isFinite(value))
    ) {
      return []
    }
    return [{ timestamp, open, high, low, close }]
  })
  bars.sort((left, right) => left.timestamp - right.timestamp)
  return bars
}

export function formatImpliedHour(timestamp: number) {
  const date = new Date(timestamp)
  const month = date.getUTCMonth() + 1
  const day = date.getUTCDate()
  const hour = `${date.getUTCHours()}`.padStart(2, '0')
  return `${month}/${day} ${hour}:00`
}

export async function fetchImpliedVolatility(
  currency: ImpliedVolCurrency,
  limit = IMPLIED_VOL_LIMIT,
  fetcher: typeof fetch = fetch
): Promise<ImpliedVolBar[]> {
  const response = await fetcher(impliedVolUrl(currency, limit))
  let payload: ImpliedVolResponse
  try {
    payload = (await response.json()) as ImpliedVolResponse
  } catch {
    throw new Error(`${currency} 隐含波动率没有读到`)
  }
  if (!response.ok || payload.code !== 0) {
    throw new Error(payload.message || `${currency} 隐含波动率没有读到`)
  }
  const bars = barsFromImpliedVolatility(payload)
  if (bars.length < 2) {
    throw new Error(`${currency} 隐含波动率不足`)
  }
  return bars
}
