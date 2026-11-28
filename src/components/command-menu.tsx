import { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { LibraryBig } from 'lucide-react'
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useSearch } from '@/context/search-provider'
import { useSecurities } from '@/directory/useSecurities'
import { EXCHANGE_LABEL } from '@/directory/securities'

function StockCommands({ close }: { close: () => void }) {
  const [term, setTerm] = useState('')
  const location = useLocation()
  const navigate = useNavigate()
  const { data = [], isPending, isError, refetch } = useSecurities()
  const results = useMemo(() => {
    const search = term.trim().normalize('NFKC').toLowerCase()
    if (!search) {
      const featured = data.find((row) => row.securityId === '600519.XSHG')
      return featured
        ? [featured, ...data.filter((row) => row !== featured).slice(0, 5)]
        : data.slice(0, 6)
    }
    return data
      .filter(
        (row) =>
          row.securityId.toLowerCase().includes(search) ||
          row.name.normalize('NFKC').toLowerCase().includes(search),
      )
      .slice(0, 24)
  }, [data, term])

  function selectStock(symbol: string, name: string) {
    close()
    navigate(
      {
        pathname: '/trade/a-share',
        search: '?' + new URLSearchParams({ symbol }),
      },
      {
        state: {
          name,
          directorySearch:
            location.pathname === '/trade/a-share/directory'
              ? location.search
              : undefined,
        },
      },
    )
  }

  return (
    <Command shouldFilter={false} label="搜索 A 股证券">
      <CommandInput
        aria-label="搜索股票名称或代码"
        placeholder="搜索股票名称或代码…"
        value={term}
        onValueChange={setTerm}
      />
      <CommandList>
        {isPending && (
          <p
            role="status"
            className="px-3 py-6 text-center text-sm text-gray-500"
          >
            正在读取股票目录…
          </p>
        )}
        {isError && (
          <CommandItem onSelect={() => void refetch()}>
            目录读取失败，点击重试
          </CommandItem>
        )}
        {!isPending && !isError && !results.length && (
          <p
            role="status"
            className="px-3 py-6 text-center text-sm text-gray-500"
          >
            没有找到匹配的股票
          </p>
        )}
        {results.length > 0 && (
          <CommandGroup heading="股票">
            {results.map((row) => (
              <CommandItem
                key={row.securityId}
                value={row.securityId}
                onSelect={() => selectStock(row.securityId, row.name)}
              >
                <span className="font-medium">{row.name}</span>
                <span className="text-xs text-gray-500">
                  {EXCHANGE_LABEL[row.exchange] || row.exchange}
                </span>
                <span className="ms-auto font-mono text-xs tabular-nums text-gray-500">
                  {row.code}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        <CommandGroup heading="证券工具">
          <CommandItem
            value="open-directory"
            onSelect={() => {
              close()
              navigate('/trade/a-share/directory')
            }}
          >
            <LibraryBig /> 打开完整股票目录
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </Command>
  )
}

export function CommandMenu() {
  const { open, setOpen } = useSearch()
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="overflow-hidden p-0" showCloseButton={false}>
        <DialogHeader className="sr-only">
          <DialogTitle>搜索股票</DialogTitle>
          <DialogDescription>
            按名称或代码搜索，使用方向键选择并按回车打开。
          </DialogDescription>
        </DialogHeader>
        {open && <StockCommands close={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  )
}
