import type { StockBar } from './quotes'

// A-share trading days; sample standard deviation of daily log returns.
const YEAR_DAYS = 252
function annualized(closes: number[]): number | null {
  if (
    closes.length < 3 ||
    closes.some((value) => !Number.isFinite(value) || value <= 0)
  )
    return null
  const returns = closes.slice(1).map((close, i) => Math.log(close / closes[i]))
  const mean = returns.reduce((sum, value) => sum + value, 0) / returns.length
  const variance =
    returns.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
    (returns.length - 1)
  return Math.sqrt(variance * YEAR_DAYS)
}

export function stockVolatility(bars: StockBar[]) {
  const closes = bars.map((bar) => bar.close)
  const windowVol = (days: number) =>
    closes.length > days ? annualized(closes.slice(-days - 1)) : null
  const rolling = bars.slice(20).map((bar, index) => {
    const vol = annualized(closes.slice(index, index + 21))
    return { timestamp: bar.timestamp, vol, price: bar.close }
  })
  const values = rolling.flatMap(({ vol }) => (vol === null ? [] : [vol]))
  const ranges = bars
    .slice(1)
    .map((bar, index) =>
      Math.max(
        bar.high - bar.low,
        Math.abs(bar.high - bars[index].close),
        Math.abs(bar.low - bars[index].close),
      ),
    )
  const lastRanges = ranges.slice(-14)
  const atr14 =
    lastRanges.length === 14 && lastRanges.every(Number.isFinite)
      ? lastRanges.reduce((sum, value) => sum + value, 0) / 14
      : null
  const lastClose = closes[closes.length - 1]
  return {
    hv20: windowVol(20),
    hv60: windowVol(60),
    hv120: windowVol(120),
    atr14,
    atrPct: atr14 !== null && lastClose > 0 ? atr14 / lastClose : null,
    rolling,
    rollingLow: values.length ? Math.min(...values) : null,
    rollingHigh: values.length ? Math.max(...values) : null,
  }
}
