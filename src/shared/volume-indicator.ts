import type {
  CandleBarColor,
  Chart,
  IndicatorFigure,
  KLineData,
} from 'klinecharts'

export function createVolumeIndicator(chart: Chart) {
  const id = chart.createIndicator({ name: 'VOL' })
  if (!id) return id
  const indicator = chart.getIndicators({ id })[0]

  const colorFigures = (figures: IndicatorFigure[]): IndicatorFigure[] =>
    figures.map((figure) =>
      figure.key === 'volume'
        ? {
            ...figure,
            styles: ({ data }) => {
              const current = data.current as
                | Pick<KLineData, 'open' | 'close'>
                | undefined
              const previous = data.prev as
                | Pick<KLineData, 'open' | 'close'>
                | undefined
              const styles = chart.getStyles().candle.bar as CandleBarColor
              let color = styles.noChangeColor
              if (current) {
                const compare =
                  styles.compareRule === 'current_open'
                    ? current.open
                    : (previous?.close ?? current.close)
                if (current.close > compare) color = styles.upColor
                else if (current.close < compare) color = styles.downColor
              }
              return { color }
            },
          }
        : figure,
    )

  const regenerate = indicator.regenerateFigures
  chart.overrideIndicator({
    id,
    name: 'VOL',
    figures: colorFigures(indicator.figures),
    regenerateFigures: regenerate
      ? (params) => colorFigures(regenerate(params))
      : null,
  })
  return id
}
