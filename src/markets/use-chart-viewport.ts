import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react'
import {
  DEFAULT_VISIBLE_POINTS,
  panRange,
  viewportForRange,
  viewportRange,
  zoomRange,
  type ChartRange,
  type ChartViewport,
} from './chart-viewport'

export function useChartViewport({
  labels,
  enabled,
  host,
  rightInset,
  initial = DEFAULT_VISIBLE_POINTS,
  maxSize = 600,
  minSize = 20,
  followInitial = false,
}: {
  labels: string[]
  enabled: boolean
  host: RefObject<HTMLDivElement | null>
  rightInset: number
  initial?: number | 'all'
  maxSize?: number
  minSize?: number
  followInitial?: boolean
}) {
  const fitted = initial === 'all' ? Math.max(labels.length, 1) : initial
  const [viewport, setViewport] = useState<ChartViewport>({
    end: null,
    size: fitted,
  })
  const spanKey =
    labels.length + ':' + (labels[0] ?? '') + ':' + (labels.at(-1) ?? '')
  useEffect(() => {
    if (initial !== 'all' && !followInitial) return
    setViewport({
      end: null,
      size: initial === 'all' ? Math.max(labels.length, 1) : initial,
    })
  }, [followInitial, initial, spanKey, labels.length])
  const [dragging, setDragging] = useState(false)
  const gesture = useRef<{
    id: number
    x: number
    width: number
    range: ChartRange
  } | null>(null)
  const range = enabled
    ? viewportRange(labels, viewport)
    : { from: 0, to: labels.length }

  const limits = { max: maxSize, min: minSize }
  const reset = () =>
    setViewport({
      end: null,
      size: initial === 'all' ? Math.max(labels.length, 1) : initial,
    })
  const zoom = (factor: number) =>
    setViewport((current) =>
      viewportForRange(
        labels,
        zoomRange(
          viewportRange(labels, current),
          factor,
          0.5,
          labels.length,
          limits,
        ),
      ),
    )
  const pan = (delta: number) =>
    setViewport((current) =>
      viewportForRange(
        labels,
        panRange(viewportRange(labels, current), delta, labels.length)
      )
    )

  useEffect(() => {
    const element = host.current
    if (!enabled || !element) return
    // Native listener is non-passive so wheel zoom stays inside this chart.
    const wheel = (event: WheelEvent) => {
      if (!event.deltaX && !event.deltaY) return
      event.preventDefault()
      const rect = element.getBoundingClientRect()
      const width = Math.max(1, rect.width - 48 - rightInset)
      setViewport((current) => {
        const visible = viewportRange(labels, current)
        const size = visible.to - visible.from
        const horizontal =
          Math.abs(event.deltaX) > Math.abs(event.deltaY) && !event.ctrlKey
        const delta = event.deltaY * (event.deltaMode === 1 ? 16 : 1)
        const next = horizontal
          ? panRange(
              visible,
              Math.round((event.deltaX * size) / width) ||
                Math.sign(event.deltaX),
              labels.length
            )
          : zoomRange(
              visible,
              Math.exp(Math.max(-300, Math.min(300, delta)) * 0.002),
              (event.clientX - rect.left - 48) / width,
              labels.length,
              limits,
            )
        return viewportForRange(labels, next)
      })
    }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => element.removeEventListener('wheel', wheel)
  }, [enabled, host, labels, rightInset, maxSize, minSize])

  const stop = (event: PointerEvent<HTMLDivElement>) => {
    if (gesture.current?.id !== event.pointerId) return
    gesture.current = null
    setDragging(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId)
  }

  return {
    range,
    dragging,
    reset,
    zoom,
    handlers: enabled
      ? {
          onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
            if (!event.isPrimary || event.button !== 0) return
            gesture.current = {
              id: event.pointerId,
              x: event.clientX,
              width: Math.max(
                1,
                event.currentTarget.clientWidth - 48 - rightInset
              ),
              range,
            }
          },
          onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
            const drag = gesture.current
            if (
              !drag ||
              drag.id !== event.pointerId ||
              Math.abs(event.clientX - drag.x) < 3
            )
              return
            if (!event.currentTarget.hasPointerCapture(event.pointerId))
              event.currentTarget.setPointerCapture(event.pointerId)
            setDragging(true)
            const delta =
              ((drag.x - event.clientX) * (drag.range.to - drag.range.from)) /
              drag.width
            setViewport(
              viewportForRange(
                labels,
                panRange(drag.range, delta, labels.length)
              )
            )
          },
          onPointerUp: stop,
          onPointerCancel: stop,
          onLostPointerCapture: stop,
          onDoubleClick: reset,
          onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
            const step = Math.max(1, Math.round((range.to - range.from) / 5))
            switch (event.key) {
              case 'ArrowLeft':
                pan(-step)
                break
              case 'ArrowRight':
                pan(step)
                break
              case '+':
              case '=':
                zoom(0.8)
                break
              case '-':
                zoom(1.25)
                break
              case 'Home':
                pan(-labels.length)
                break
              case 'End':
                reset()
                break
              default:
                return
            }
            event.preventDefault()
          },
        }
      : {},
  }
}
