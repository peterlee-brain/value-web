import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/tremor/Card'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { BtcKline } from './btc-kline'
import { MacroChart, type MacroSeriesSpec } from './macro-chart'
import { loadBtcRealizedVolatility } from './btc-volatility'
import {
  fetchImpliedVolatility,
  type ImpliedVolCurrency,
} from './implied-volatility'
import {
  fetchTokenKlines,
  quoteFromBars,
  TOKEN_INTERVALS,
  type TokenInterval,
} from './token-klines'
import { btcNews, BTC_NEWS_PAGE_SIZE } from './news'

const currencyNumber = new Intl.NumberFormat('zh-CN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const percent = (value: number) => (100 * value).toFixed(2) + '%'
const utcHour = (time: number) =>
  new Date(time).toISOString().slice(0, 16).replace('T', ' ')
const signed = (value: number) => (value > 0 ? '+' : '') + value.toFixed(2)
const fetchWithSignal =
  (signal: AbortSignal): typeof fetch =>
  (input, init) =>
    fetch(input, { ...init, signal })

function LoadState({
  pending,
  error,
  retry,
}: {
  pending: boolean
  error?: Error | null
  retry: () => void
}) {
  const message =
    error?.message === 'token not found' ||
    error?.message === '行情接口返回 404'
      ? '暂无已入库的 BTCUSDT 行情'
      : error?.message
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-2 py-3 text-sm text-muted-foreground"
    >
      {pending ? '正在读取数据…' : message || '暂无已入库数据'}
      {!pending && (
        <Button size="sm" variant="outline" onClick={retry}>
          重新读取
        </Button>
      )}
    </div>
  )
}

function ImpliedPanel({ currency }: { currency: ImpliedVolCurrency }) {
  const query = useQuery({
    queryKey: ['dvol', currency],
    queryFn: ({ signal }) =>
      fetchImpliedVolatility(currency, 720, fetchWithSignal(signal)),
    staleTime: 60000,
  })
  const rows = useMemo(
    () =>
      query.data?.map((p) => ({ month: utcHour(p.timestamp), vol: p.close })),
    [query.data],
  )
  const last = rows?.at(-1),
    prev = rows?.at(-2)
  return (
    <Card>
      <h3 className="text-base font-semibold">{currency} 隐含波动率</h3>
      <p className="mt-1 text-xs text-muted-foreground">
        Deribit DVOL · 小时收盘 · UTC
      </p>
      {last && prev && rows ? (
        <>
          <p className="mt-4 text-3xl font-semibold tracking-tight tabular-nums">
            {last.vol.toFixed(2)}%
          </p>
          <p className="mb-4 text-xs text-muted-foreground">
            {signed(last.vol - prev.vol)} 点 · {last.month}
          </p>
          <MacroChart
            interactive
            title={currency + ' DVOL 历史'}
            rows={rows}
            series={[
              {
                key: 'vol',
                name: '年化隐含波动率',
                tone: 'steel',
                unit: '%',
                digits: 2,
                percentile: false,
              },
            ]}
          />
        </>
      ) : (
        <LoadState
          pending={query.isPending}
          error={query.error}
          retry={() => void query.refetch()}
        />
      )}
    </Card>
  )
}

function SpotPanel() {
  const [interval, setInterval] = useState<TokenInterval>('1h')
  const [ma, setMa] = useState([5, 20, 60]),
    [ema, setEma] = useState<number[]>([])
  const query = useQuery({
    queryKey: ['spot', 'BTC', interval],
    queryFn: ({ signal }) =>
      fetchTokenKlines('BTC', interval, 500, fetchWithSignal(signal)),
    staleTime: 60000,
  })
  const series = query.data,
    quote = series && quoteFromBars(series.bars)
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">比特币现货</h2>
          <p className="text-sm text-muted-foreground">BTCUSDT · Binance</p>
        </div>
        <div className="flex flex-wrap gap-1" role="group" aria-label="K线周期">
          {TOKEN_INTERVALS.map((item) => (
            <Button
              key={item.id}
              size="sm"
              variant={interval === item.id ? 'secondary' : 'ghost'}
              aria-pressed={interval === item.id}
              onClick={() => setInterval(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      </div>
      {quote && series ? (
        <>
          <div className="my-4">
            <p className="text-3xl font-semibold tracking-tight tabular-nums">
              {currencyNumber.format(quote.last)}{' '}
              <small className="text-xs text-muted-foreground">USDT</small>
            </p>
            <p
              className={
                quote.change >= 0 ? 'text-emerald-700' : 'text-red-700'
              }
            >
              {signed(quote.change)} USDT　{signed(100 * quote.changePct)}%
            </p>
          </div>
          <BtcKline
            series={series}
            ma={ma}
            ema={ema}
            onMaChange={setMa}
            onEmaChange={setEma}
          />
          <p className="mt-3 text-xs text-muted-foreground">
            绿涨红跌，对照前一根收盘。4、8、24 小时周期由 1 小时线合成。共{' '}
            {series.bars.length} 根。
          </p>
        </>
      ) : (
        <LoadState
          pending={query.isPending}
          error={query.error}
          retry={() => void query.refetch()}
        />
      )}
    </Card>
  )
}

const volatilityTracks: MacroSeriesSpec[] = [
  {
    key: 'value',
    name: '20 日年化',
    tone: 'steel',
    unit: '%',
    digits: 2,
    percentile: false,
    band: {
      upperKey: 'upper',
      lowerKey: 'lower',
      aboveTone: 'red',
      belowTone: 'red',
    },
  },
  {
    key: 'upper',
    name: '32 日上轨',
    tone: 'gold',
    unit: '%',
    digits: 2,
    percentile: false,
    dashed: true,
  },
  {
    key: 'mid',
    name: '32 日中轨',
    tone: 'gold',
    unit: '%',
    digits: 2,
    percentile: false,
  },
  {
    key: 'lower',
    name: '32 日下轨',
    tone: 'gold',
    unit: '%',
    digits: 2,
    percentile: false,
    dashed: true,
  },
  {
    key: 'price',
    name: '收盘价',
    tone: 'green',
    unit: 'USDT',
    digits: 2,
    percentile: false,
    axis: 'right',
  },
]

function RealizedVolatility() {
  const query = useQuery({
    queryKey: ['btc-realized-volatility'],
    queryFn: ({ signal }) => loadBtcRealizedVolatility(fetchWithSignal(signal)),
    staleTime: 60000,
  })
  const data = query.data
  const rows = useMemo(
    () =>
      data?.rolling.map((r, i) => {
        const band = data.boll32[i]
        return {
          month: utcHour(r.timestamp).slice(0, 10),
          value: r.vol * 100,
          price: r.price,
          upper: band && 100 * band.upper,
          lower: band && 100 * band.lower,
          mid: band && 100 * band.mid,
        }
      }),
    [data],
  )
  return (
    <Card>
      <h2 className="text-lg font-semibold">已实现波动率</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        BTCUSDT 完整 UTC 日线 · 对数收益率 · 每年 365 天
      </p>
      {data && rows ? (
        <>
          <dl className="my-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {[
              ['20 日年化', percent(data.hv20)],
              ['60 日年化', percent(data.hv60)],
              ['120 日年化', percent(data.hv120)],
              [
                '20 日波动率区间',
                percent(data.rollingLow) + ' – ' + percent(data.rollingHigh),
              ],
              ['14 日 ATR', currencyNumber.format(data.atr14) + ' USDT'],
              ['ATR / 收盘价', percent(data.atrPct)],
              [
                '区间最高收盘价',
                currencyNumber.format(data.priceHigh) + ' USDT',
              ],
              [
                '区间最低收盘价',
                currencyNumber.format(data.priceLow) + ' USDT',
              ],
            ].map(([key, value]) => (
              <div key={key}>
                <dt className="text-xs text-muted-foreground">{key}</dt>
                <dd className="mt-1 font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <MacroChart
            title="20 日年化波动率与布林带"
            interactive
            rows={rows}
            series={volatilityTracks}
          />
        </>
      ) : (
        <LoadState
          pending={query.isPending}
          error={query.error}
          retry={() => void query.refetch()}
        />
      )}
    </Card>
  )
}

function News() {
  const [page, setPage] = useState(1)
  const pages = Math.ceil(btcNews.length / BTC_NEWS_PAGE_SIZE)
  return (
    <Card>
      <div className="flex items-baseline gap-3">
        <h2 className="text-lg font-semibold">资讯</h2>
        <span className="text-xs text-muted-foreground">示例稿</span>
      </div>
      {btcNews
        .slice((page - 1) * BTC_NEWS_PAGE_SIZE, page * BTC_NEWS_PAGE_SIZE)
        .map((item) => (
          <article className="space-y-1 border-b py-3" key={item.id}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>{item.source}</span>
              <time dateTime={item.publishedAt}>{item.publishedAt}</time>
            </div>
            <h3 className="font-medium">{item.title}</h3>
            <p className="text-sm text-muted-foreground">{item.summary}</p>
          </article>
        ))}
      <nav
        aria-label="资讯翻页"
        className="mt-3 flex flex-wrap items-center justify-end gap-1"
      >
        <Button
          size="sm"
          variant="ghost"
          disabled={page === 1}
          onClick={() => setPage(page - 1)}
        >
          上一页
        </Button>
        {Array.from({ length: pages }, (_, i) => (
          <Button
            key={i}
            size="sm"
            variant={page === i + 1 ? 'secondary' : 'ghost'}
            aria-current={page === i + 1 ? 'page' : undefined}
            onClick={() => setPage(i + 1)}
          >
            {i + 1}
          </Button>
        ))}
        <Button
          size="sm"
          variant="ghost"
          disabled={page === pages}
          onClick={() => setPage(page + 1)}
        >
          下一页
        </Button>
      </nav>
    </Card>
  )
}

export default function CryptoPage() {
  return (
    <div className="min-w-0 space-y-5">
      <h1 className="text-3xl font-semibold tracking-tight">加密资产</h1>
      <Tabs defaultValue="dvol">
        <TabsList>
          <TabsTrigger value="dvol">市场波动率</TabsTrigger>
          <TabsTrigger value="spot">比特币现货</TabsTrigger>
        </TabsList>
        <TabsContent value="dvol" className="mt-5 space-y-4">
          <h2 className="text-lg font-semibold">30 天预期波动率</h2>
          <div className="grid min-w-0 gap-4 xl:grid-cols-2">
            <ImpliedPanel currency="BTC" />
            <ImpliedPanel currency="ETH" />
          </div>
        </TabsContent>
        <TabsContent value="spot" className="mt-5 space-y-4">
          <SpotPanel />
          <RealizedVolatility />
          <News />
        </TabsContent>
      </Tabs>
    </div>
  )
}
