import { useEffect, useRef } from 'react'
import {
  dispose,
  init,
  type Chart,
  type Crosshair,
  type KLineData,
} from 'klinecharts'
import { chartStyles } from '../shared/chart-styles'
import { dateOf, recentCount } from './charts'
import type { StockAdjustment } from './quotes'
import { createVolumeIndicator } from '../shared/volume-indicator'

export function StockKline({
  securityId,
  name,
  bars,
  onHoverDate,
  onVisibleRange,
  linkedDate,
  adjustment = 'qfq',
}: {
  securityId: string
  name: string
  bars: KLineData[]
  linkedDate?: string
  onHoverDate?: (date: string | undefined) => void
  onVisibleRange?: (range: { from: string; to: string }) => void
  adjustment?: StockAdjustment
}) {
  const hoverCallback = useRef(onHoverDate)
  hoverCallback.current = onHoverDate
  const rangeCallback = useRef(onVisibleRange)
  rangeCallback.current = onVisibleRange
  const chart = useRef<Chart | null>(null)
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = host.current
    if (!element) return

    const instance = init(element, {
      locale: 'zh-CN',
      timezone: 'Asia/Shanghai',
      styles: chartStyles('light'),
    })
    if (!instance) return
    chart.current = instance
    instance.setMaxOffsetRightDistance(80)
    instance.setOffsetRightDistance(4)
    instance.setLayoutOptions({ barSpaceLimit: { min: 0.01, max: 50 } })

    instance.setSymbol({
      ticker: securityId.split('.')[0],
      pricePrecision: 2,
      volumePrecision: 0,
    })
    instance.setPeriod({ span: 1, type: 'day' })
    instance.setDataLoader({
      getBars: ({ type, callback }) => {
        if (type !== 'init') {
          callback([], false)
          return
        }
        callback(bars, false)
      },
    })
    instance.createIndicator({
      name: 'MA',
      paneId: 'candle_pane',
      calcParams: [5, 20, 60],
    })
    instance.subscribeAction('onCrosshairChange', (crosshair) => {
      const bar = (crosshair as Crosshair | undefined)?.kLineData
      hoverCallback.current?.(
        bar ? new Date(bar.timestamp).toISOString().slice(0, 10) : undefined,
      )
    })
    const publishRange = () => {
      if (!bars.length) return
      const range = instance.getVisibleRange()
      const start = Math.max(0, Math.min(bars.length - 1, range.realFrom))
      const end = Math.max(start, Math.min(bars.length - 1, range.realTo - 1))
      rangeCallback.current?.({
        from: dateOf(bars[start].timestamp),
        to: dateOf(bars[end].timestamp),
      })
    }
    instance.subscribeAction('onVisibleRangeChange', publishRange)
    const fit = requestAnimationFrame(() => {
      const width =
        instance.getSize('candle_pane', 'main')?.width ||
        element.clientWidth - 64
      const visible = recentCount(
        bars.map((bar) => dateOf(bar.timestamp)),
        6,
      )
      instance.setBarSpace(
        Math.max(0.01, Math.min(50, (width - 4) / visible)),
      )
      instance.scrollToRealTime()
      publishRange()
    })
    const volumeId = createVolumeIndicator(instance)
    const volume = instance.getIndicators({ id: volumeId ?? undefined })[0]
    if (volume?.paneId) {
      instance.setPaneOptions({ id: volume.paneId, height: 92 })
    }

    const observer = new ResizeObserver(() => {
      if (element.clientWidth > 0) instance.resize()
    })
    observer.observe(element)

    return () => {
      cancelAnimationFrame(fit)
      observer.disconnect()
      chart.current = null
      dispose(element)
    }
  }, [securityId, bars])

  useEffect(() => {
    const instance = chart.current
    if (!instance) return
    if (!linkedDate) {
      instance.executeAction('onCrosshairChange', {})
      return
    }
    const timestamp = Date.parse(linkedDate + 'T00:00:00Z')
    const bar = bars.find((item) => item.timestamp === timestamp)
    if (!bar) return
    const position = instance.convertToPixel(
      { timestamp, value: bar.close },
      { paneId: 'candle_pane' },
    )
    if (!Array.isArray(position))
      instance.executeAction('onCrosshairChange', {
        ...position,
        paneId: 'candle_pane',
      })
  }, [linkedDate, bars])
  return (
    <div
      ref={host}
      className="h-[300px] w-full sm:h-[330px]"
      onMouseLeave={() => hoverCallback.current?.(undefined)}
      role="img"
      aria-label={`${name}${adjustment === 'qfq' ? '前复权' : '不复权'}日K线`}
    />
  )
}
