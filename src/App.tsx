import { lazy, Suspense, useEffect } from 'react'
import { Search } from '@/components/search'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/tremor/Card'
import {
  TabNavigation,
  TabNavigationLink,
} from '@/components/tremor/TabNavigation'
import {
  ArrowRight,
  ChartNoAxesColumnIncreasing,
  LibraryBig,
} from 'lucide-react'
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'
import { useSecurities } from './directory/useSecurities'

const StockResearch = lazy(() => import('./stock/StockResearch'))
const DirectoryPage = lazy(() => import('./directory/DirectoryPage'))
const MacroPage = lazy(() => import('./markets/MacroPage'))
const CryptoPage = lazy(() => import('./markets/CryptoPage'))
const aShare = '/trade/a-share'
const directory = aShare + '/directory'
const nav = [
  { path: aShare, label: 'A 股' },
  { path: '/trade/macro', label: '宏观' },
  { path: '/trade/crypto', label: '加密资产' },
  { path: '/trade/hk', label: '港股' },
  { path: '/trade/us', label: '美股' },
]
const catalogNav = { path: directory, label: '股票目录' }

function StockView({
  id,
  label,
  onOpenDirectory,
}: {
  id: string
  label?: string
  onOpenDirectory: () => void
}) {
  const directoryQuery = useSecurities()
  const name =
    directoryQuery.data?.find((row) => row.securityId === id)?.name ||
    label ||
    id
  return (
    <StockResearch
      key={id}
      securityId={id}
      name={name}
      onOpenDirectory={onOpenDirectory}
    />
  )
}

function StockRoute({ onOpenDirectory }: { onOpenDirectory: () => void }) {
  const [params] = useSearchParams()
  const { state } = useLocation()
  const id = params.get('symbol') || '600519.XSHG'
  if (id === '600519.XSHG')
    return (
      <StockResearch
        key={id}
        securityId={id}
        name="贵州茅台"
        onOpenDirectory={onOpenDirectory}
      />
    )
  return (
    <StockView id={id} label={state?.name} onOpenDirectory={onOpenDirectory} />
  )
}

function Unavailable({ market }: { market: string }) {
  return (
    <Card className="mt-4 flex min-h-64 flex-col items-center justify-center gap-3">
      <h1 className="text-2xl font-semibold">{market}</h1>
      <p className="text-sm text-gray-500">暂未接入{market}行情。</p>
      <Button variant="outline" asChild>
        <Link to={aShare}>
          查看 A 股研究 <ArrowRight />
        </Link>
      </Button>
    </Card>
  )
}

function Loading() {
  return (
    <div role="status" className="py-16 text-center text-sm text-gray-500">
      正在加载…
    </div>
  )
}

export default function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const page = [...nav, catalogNav].find(
    (item) => item.path === location.pathname,
  )
  const pageLabel = page?.label || '交易研究'
  const currentStock = new URLSearchParams(location.search).get('symbol')
  useEffect(() => {
    document.title = pageLabel + ' · Value'
    window.scrollTo(0, 0)
  }, [location.pathname, pageLabel, currentStock])
  function openDirectory() {
    const previous = location.state?.directorySearch
    const search = typeof previous === 'string' ? previous : ''
    navigate({ pathname: directory, search })
  }
  function openStock(id: string, name: string) {
    navigate(
      {
        pathname: aShare,
        search: '?' + new URLSearchParams({ symbol: id }).toString(),
      },
      {
        state: {
          name,
          directorySearch:
            location.pathname === directory ? location.search : undefined,
        },
      },
    )
  }
  // Adapted from the top navigation of Tremor's Overview template.
  return (
    <>
      <a
        href="#main-content"
        className="sr-only z-50 rounded bg-white p-3 focus:not-sr-only focus:absolute"
      >
        跳到主要内容
      </a>
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-[92rem] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-10">
          <Link
            to={aShare}
            aria-label="Value 首页"
            className="flex shrink-0 items-center gap-2 rounded-sm focus-visible:outline-indigo-600"
          >
            <span className="grid size-8 place-items-center rounded-lg bg-indigo-600 text-white">
              <ChartNoAxesColumnIncreasing size={20} strokeWidth={2.6} />
            </span>
            <strong className="text-[21px] leading-none font-semibold tracking-[-0.06em] text-gray-950">
              Value
            </strong>
            <span
              className="ml-1.5 hidden h-4 w-px bg-gray-200 sm:block"
              aria-hidden="true"
            />
            <span className="hidden pl-1 text-sm text-gray-500 sm:block">
              投资研究
            </span>
          </Link>
          <div className="flex min-w-0 items-center gap-2.5">
            <Search
              placeholder="搜索股票"
              aria-label="搜索股票"
              className="w-28 flex-none sm:w-52"
            />
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="hidden text-gray-600 sm:inline-flex"
            >
              <Link to={directory}>
                <LibraryBig />
                股票目录
              </Link>
            </Button>
          </div>
        </div>
        <div className="mx-auto max-w-[92rem] overflow-x-auto px-2.5 [scrollbar-width:none] sm:px-4 lg:px-8">
          <TabNavigation
            aria-label="交易市场"
            className="gap-2 border-b-0 sm:gap-3"
          >
            {nav.map((item) => (
              <TabNavigationLink
                key={item.path}
                asChild
                active={
                  location.pathname === item.path ||
                  (location.pathname === directory && item.path === aShare)
                }
              >
                <Link to={item.path}>{item.label}</Link>
              </TabNavigationLink>
            ))}
          </TabNavigation>
        </div>
      </header>
      <main
        id="main-content"
        className="mx-auto min-w-0 max-w-[92rem] px-4 pt-5 pb-12 sm:px-6 sm:pt-6 lg:px-10 lg:pt-7"
      >
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<Navigate replace to={aShare} />} />
            <Route path="/trade" element={<Navigate replace to={aShare} />} />
            <Route
              path={aShare}
              element={<StockRoute onOpenDirectory={openDirectory} />}
            />
            <Route
              path={directory}
              element={<DirectoryPage onSelect={openStock} />}
            />
            <Route path="/trade/macro" element={<MacroPage />} />
            <Route path="/trade/crypto" element={<CryptoPage />} />
            <Route path="/trade/hk" element={<Unavailable market="港股" />} />
            <Route path="/trade/us" element={<Unavailable market="美股" />} />
            <Route
              path="*"
              element={
                <section className="py-16 text-center">
                  <h1>页面不存在</h1>
                  <Link to={aShare}>
                    返回 A 股研究 <ArrowRight size={16} />
                  </Link>
                </section>
              }
            />
          </Routes>
        </Suspense>
      </main>
    </>
  )
}
