export type ChartRange = { from: number; to: number }
export type ChartViewport = { end: string | null; size: number }
export const DEFAULT_VISIBLE_POINTS = 120

function fitRange(from: number, size: number, total: number): ChartRange {
  const count = Math.min(total, Math.max(1, Math.round(size)))
  const start = Math.max(0, Math.min(total - count, Math.round(from)))
  return { from: start, to: start + count }
}

export function viewportRange(
  labels: string[],
  viewport: ChartViewport
): ChartRange {
  const anchor = viewport.end == null ? -1 : labels.indexOf(viewport.end)
  const end = anchor < 0 ? labels.length : anchor + 1
  return fitRange(
    end - Math.min(viewport.size, labels.length),
    viewport.size,
    labels.length
  )
}

export function viewportForRange(
  labels: string[],
  range: ChartRange
): ChartViewport {
  return {
    end: range.to >= labels.length ? null : (labels[range.to - 1] ?? null),
    size: range.to - range.from,
  }
}

export function panRange(
  range: ChartRange,
  delta: number,
  total: number
): ChartRange {
  return fitRange(range.from + delta, range.to - range.from, total)
}

export function zoomRange(
  range: ChartRange,
  factor: number,
  anchor: number,
  total: number,
  limits: { max?: number; min?: number } = {},
): ChartRange {
  const size = range.to - range.from
  const maxSize = limits.max ?? 600
  const minSize = Math.min(total, limits.min ?? 20)
  const nextSize = Math.min(
    total,
    maxSize,
    Math.max(minSize, Math.round(size * factor)),
  )
  const ratio = Math.max(0, Math.min(1, anchor))
  const anchorIndex = range.from + Math.max(0, size - 1) * ratio
  return fitRange(
    anchorIndex - Math.max(0, nextSize - 1) * ratio,
    nextSize,
    total
  )
}
