import type { DeepPartial, Styles } from 'klinecharts'

const UP = '#d64545'
const DOWN = '#1f8a4c'
const FLAT = '#8a8a8a'

export function chartStyles(
  theme: 'light' | 'dark',
  market: 'ashare' | 'crypto' = 'ashare',
): DeepPartial<Styles> {
  const up = market === 'crypto' ? DOWN : UP
  const down = market === 'crypto' ? UP : DOWN
  const ink = theme === 'dark' ? '#e4e4e7' : '#3f3f46'
  const line =
    theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(24,24,27,0.08)'
  const mark = theme === 'dark' ? '#a1a1aa' : '#52525b'
  const tag = theme === 'dark' ? '#27272a' : '#18181b'

  return {
    grid: {
      horizontal: { color: line },
      vertical: { color: line },
    },
    candle: {
      bar: {
        compareRule: 'previous_close',
        upColor: up,
        downColor: down,
        noChangeColor: FLAT,
        upBorderColor: up,
        downBorderColor: down,
        noChangeBorderColor: FLAT,
        upWickColor: up,
        downWickColor: down,
        noChangeWickColor: FLAT,
      },
      priceMark: {
        last: {
          compareRule: 'previous_close',
          upColor: up,
          downColor: down,
          noChangeColor: FLAT,
        },
      },
      tooltip: {
        title: { color: ink },
        legend: { color: ink },
      },
    },
    indicator: {
      tooltip: {
        title: { color: ink },
        legend: { color: ink },
      },
    },
    xAxis: {
      axisLine: { color: line },
      tickText: { color: mark },
    },
    yAxis: {
      axisLine: { color: line },
      tickText: { color: mark },
    },
    separator: { color: line },
    crosshair: {
      horizontal: {
        line: { color: mark },
        text: { backgroundColor: tag, color: '#fafafa' },
      },
      vertical: {
        line: { color: mark },
        text: { backgroundColor: tag, color: '#fafafa' },
      },
    },
  }
}
