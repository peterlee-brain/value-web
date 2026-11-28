import { useEffect, useRef, useState, type RefObject } from 'react'
import {
  dispose,
  init,
  type Chart,
  type IndicatorTooltipData,
} from 'klinecharts'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { useTheme } from './chart-theme'
import { chartStyles } from '../shared/chart-styles'
import { tokenInterval, type TokenKlineSeries } from './token-klines'
import { createVolumeIndicator } from '../shared/volume-indicator'

const SUGGESTED_PERIODS = [5, 10, 20, 60, 120]

type AverageName = 'MA' | 'EMA'

type Props = {
  series: TokenKlineSeries
  ma: number[]
  ema: number[]
  onMaChange: (periods: number[]) => void
  onEmaChange: (periods: number[]) => void
}

function settingFeature(dark: boolean) {
  return {
    id: 'setting',
    position: 'middle' as const,
    marginLeft: 4,
    marginTop: 2,
    marginRight: 2,
    marginBottom: 2,
    paddingLeft: 4,
    paddingTop: 1,
    paddingRight: 4,
    paddingBottom: 1,
    size: 12,
    color: dark ? '#e4e4e7' : '#3f3f46',
    activeColor: dark ? '#09090b' : '#fafafa',
    backgroundColor: dark ? 'rgba(255,255,255,0.12)' : 'rgba(24,24,27,0.08)',
    activeBackgroundColor: dark ? '#fafafa' : '#18181b',
    borderRadius: 2,
    type: 'icon_font' as const,
    content: { family: 'sans-serif', code: '设置' },
  }
}

function syncMovingAverage(
  instance: Chart,
  name: AverageName,
  params: number[],
  idRef: { current: string | null },
  dark: boolean,
) {
  const tooltip = () =>
    ({ features: [settingFeature(dark)] }) as IndicatorTooltipData
  if (idRef.current) {
    const updated = instance.overrideIndicator({
      id: idRef.current,
      name,
      calcParams: params,
      createTooltipDataSource: tooltip,
    })
    if (updated) return
    instance.removeIndicator({ id: idRef.current })
    idRef.current = null
  }
  idRef.current = instance.createIndicator(
    {
      name,
      paneId: 'candle_pane',
      calcParams: params,
      createTooltipDataSource: tooltip,
    },
    true,
  )
}

function sortPeriods(periods: number[]) {
  return [...periods].sort((left, right) => left - right)
}

function AverageEditor({
  name,
  periods,
  panelRef,
  onChange,
  onClose,
}: {
  name: AverageName
  periods: number[]
  panelRef: RefObject<HTMLDivElement | null>
  onChange: (periods: number[]) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  function addPeriod(raw: string) {
    const period = Number(raw)
    if (!Number.isInteger(period) || period < 1 || period > 500) return
    if (!periods.includes(period)) onChange(sortPeriods([...periods, period]))
    setDraft('')
  }

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={`设置${name}`}
      className="absolute top-9 left-0 z-20 w-72 max-w-full rounded-lg border bg-background p-3 shadow-lg"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="text-sm font-medium">{name}</h4>
        <Button
          size="sm"
          variant="ghost"
          type="button"
          className="text-xs text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          onClick={onClose}
        >
          关闭
        </Button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        填一个周期后加入。再点已选的数字可以去掉。
      </p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          addPeriod(draft)
        }}
      >
        <Input
          ref={inputRef}
          inputMode="numeric"
          aria-label={`${name}周期`}
          className="h-8 min-w-0 flex-1 border bg-transparent px-2 text-sm tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring"
          placeholder="例如 12"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button
          size="sm"
          variant="ghost"
          type="submit"
          className="rounded-md bg-foreground px-2.5 text-sm text-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          加入
        </Button>
      </form>
      <div className="mt-3 flex flex-wrap gap-1">
        {periods.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            还没有周期，图上不画线。
          </p>
        ) : (
          periods.map((period) => (
            <Button
              size="sm"
              variant="ghost"
              key={period}
              type="button"
              className="rounded-md bg-foreground px-2 py-0.5 text-xs text-background tabular-nums focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              onClick={() =>
                onChange(periods.filter((item) => item !== period))
              }
            >
              {period}
            </Button>
          ))
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-1">
        {SUGGESTED_PERIODS.map((period) => {
          const selected = periods.includes(period)
          return (
            <Button
              size="sm"
              variant="ghost"
              key={period}
              type="button"
              aria-pressed={selected}
              className={cn(
                'rounded-md px-2 py-0.5 text-xs tabular-nums focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                selected
                  ? 'bg-foreground text-background'
                  : 'text-muted-foreground hover:bg-muted',
              )}
              onClick={() =>
                onChange(
                  selected
                    ? periods.filter((item) => item !== period)
                    : sortPeriods([...periods, period]),
                )
              }
            >
              {period}
            </Button>
          )
        })}
      </div>
    </div>
  )
}

export function BtcKline({ series, ma, ema, onMaChange, onEmaChange }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const chart = useRef<Chart | null>(null)
  const maId = useRef<string | null>(null)
  const emaId = useRef<string | null>(null)
  const [editing, setEditing] = useState<AverageName | null>(null)
  const { resolvedTheme } = useTheme()

  useEffect(() => {
    const element = host.current
    if (!element) return

    const instance = init(element, {
      locale: 'zh-CN',
      timezone: 'Asia/Shanghai',
      styles: chartStyles(resolvedTheme, 'crypto'),
    })
    if (!instance) return
    chart.current = instance
    instance.setMaxOffsetRightDistance(80)

    instance.setSymbol({
      ticker: 'BTCUSDT',
      pricePrecision: 2,
      volumePrecision: 2,
    })
    instance.setDataLoader({
      getBars: ({ type, callback }) => {
        callback(type === 'init' ? series.bars : [], false)
      },
    })
    instance.setPeriod(tokenInterval(series.interval).period)
    const onFeatureClick = (data?: unknown) => {
      const payload = data as {
        feature?: { id?: string }
        indicator?: { name?: string }
      }
      if (payload.feature?.id !== 'setting') return
      const name = payload.indicator?.name
      if (name !== 'MA' && name !== 'EMA') return
      setEditing((current) => (current === name ? null : name))
    }
    instance.subscribeAction('onIndicatorTooltipFeatureClick', onFeatureClick)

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
      instance.unsubscribeAction(
        'onIndicatorTooltipFeatureClick',
        onFeatureClick,
      )
      observer.disconnect()
      chart.current = null
      maId.current = null
      emaId.current = null
      dispose(element)
    }
    // Theme changes are applied below so the chart is not rebuilt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [series])

  useEffect(() => {
    const instance = chart.current
    if (!instance) return
    const dark = resolvedTheme === 'dark'
    syncMovingAverage(instance, 'MA', ma, maId, dark)
    syncMovingAverage(instance, 'EMA', ema, emaId, dark)
  }, [ma, ema, resolvedTheme, series])

  useEffect(() => {
    chart.current?.setStyles(chartStyles(resolvedTheme, 'crypto'))
  }, [resolvedTheme])

  useEffect(() => {
    if (!editing) return
    const close = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (panelRef.current?.contains(target)) return
      if (host.current?.contains(target)) return
      setEditing(null)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setEditing(null)
    }
    const timer = window.setTimeout(() => {
      document.addEventListener('pointerdown', close)
    }, 0)
    document.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [editing])

  const label = tokenInterval(series.interval).label
  return (
    <div className="relative">
      <div className="mb-2 flex flex-wrap gap-2" aria-label="技术指标">
        {(['MA', 'EMA'] as const).map((name) => (
          <Button
            type="button"
            size="sm"
            variant="outline"
            key={name}
            onClick={() => setEditing(editing === name ? null : name)}
          >
            {name} 设置
          </Button>
        ))}
      </div>
      <div
        ref={host}
        className="h-[350px] w-full sm:h-[450px]"
        role="img"
        aria-label={`比特币${label}K线。图例旁的“设置”可以改 MA 和 EMA 周期`}
      />
      {editing ? (
        <AverageEditor
          name={editing}
          periods={editing === 'MA' ? ma : ema}
          panelRef={panelRef}
          onChange={editing === 'MA' ? onMaChange : onEmaChange}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  )
}
