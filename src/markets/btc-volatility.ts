import { tokenKlineUrl } from './token-klines'

export const BTC_VOL_WINDOW = 20
export const BTC_VOL_BOLL_PERIOD = 32
export const BTC_VOL_YEAR_DAYS = 365

export type BtcDailyBar = {
  timestamp: number
  high: number
  low: number
  close: number
}

export type BtcVolPoint = {
  timestamp: number
  vol: number
  price: number
}

export type BtcVolBand = { upper: number; mid: number; lower: number }

export type BtcRealizedVolatility = {
  hv20: number
  hv60: number
  hv120: number
  atr14: number
  atrPct: number
  rolling: BtcVolPoint[]
  rollingHigh: number
  rollingLow: number
  priceHigh: number
  priceLow: number
  boll32: Array<BtcVolBand | null>
  boll32Latest: BtcVolBand
}

type TokenKlineBar = {
  open_time: string
  high: string
  low: string
  close: string
  hour_count: number
}

function mean(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

export function annualizedVol(returns: number[], yearDays = BTC_VOL_YEAR_DAYS) {
  const average = mean(returns)
  const variance =
    returns.reduce((sum, value) => sum + (value - average) ** 2, 0) /
    (returns.length - 1)
  return Math.sqrt(variance) * Math.sqrt(yearDays)
}

function bollingerAt(
  values: number[],
  index: number,
  period: number,
  mult: number
) {
  const window = values.slice(index + 1 - period, index + 1)
  const mid = mean(window)
  const variance =
    window.reduce((sum, value) => sum + (value - mid) ** 2, 0) / period
  const deviation = Math.sqrt(variance)
  return {
    upper: mid + mult * deviation,
    mid,
    lower: mid - mult * deviation,
  }
}

export function realizedVolatility(bars: BtcDailyBar[]): BtcRealizedVolatility {
  if (bars.length < 121) {
    throw new Error('完整日线不足，算不出 120 日波动率')
  }
  const returns: number[] = []
  for (let index = 1; index < bars.length; index += 1) {
    returns.push(Math.log(bars[index].close / bars[index - 1].close))
  }
  const windowVol = (window: number) => annualizedVol(returns.slice(-window))
  const rolling = bars.slice(BTC_VOL_WINDOW).map((bar, index) => ({
    timestamp: bar.timestamp,
    vol: annualizedVol(returns.slice(index, index + BTC_VOL_WINDOW)),
    price: bar.close,
  }))
  const rollingValues = rolling.map((point) => point.vol)
  const rollingPrices = rolling.map((point) => point.price)
  const boll32 = rollingValues.map((_, index) =>
    index + 1 < BTC_VOL_BOLL_PERIOD
      ? null
      : bollingerAt(rollingValues, index, BTC_VOL_BOLL_PERIOD, 2)
  )
  const ranges: number[] = []
  for (let index = 1; index < bars.length; index += 1) {
    const bar = bars[index]
    const prevClose = bars[index - 1].close
    ranges.push(
      Math.max(
        bar.high - bar.low,
        Math.abs(bar.high - prevClose),
        Math.abs(bar.low - prevClose)
      )
    )
  }
  const atr14 = mean(ranges.slice(-14))
  const lastClose = bars[bars.length - 1].close
  return {
    hv20: windowVol(20),
    hv60: windowVol(60),
    hv120: windowVol(120),
    atr14,
    atrPct: atr14 / lastClose,
    rolling,
    rollingHigh: Math.max(...rollingValues),
    rollingLow: Math.min(...rollingValues),
    priceHigh: Math.max(...rollingPrices),
    priceLow: Math.min(...rollingPrices),
    boll32,
    boll32Latest: bollingerAt(
      rollingValues,
      rollingValues.length - 1,
      BTC_VOL_BOLL_PERIOD,
      2
    ),
  }
}

export function parseCompleteDailyBars(bars: TokenKlineBar[]): BtcDailyBar[] {
  return bars.flatMap((bar) => {
    if (bar.hour_count < 24) return []
    const timestamp = Date.parse(bar.open_time)
    const high = Number(bar.high)
    const low = Number(bar.low)
    const close = Number(bar.close)
    if (
      !Number.isFinite(timestamp) ||
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      !Number.isFinite(close) ||
      close <= 0
    ) {
      return []
    }
    return [{ timestamp, high, low, close }]
  })
}

export async function loadBtcRealizedVolatility(
  fetchImpl: typeof fetch = fetch
): Promise<BtcRealizedVolatility> {
  const response = await fetchImpl(tokenKlineUrl('BTC', '24h', 400))
  if (!response.ok) {
    throw new Error(`行情接口返回 ${response.status}`)
  }
  const body = (await response.json()) as {
    code?: number
    message?: string
    data?: { bars?: TokenKlineBar[] }
  }
  if (body.code !== 0) {
    throw new Error(body.message || '行情接口没有返回日线')
  }
  return realizedVolatility(parseCompleteDailyBars(body.data?.bars ?? []))
}
