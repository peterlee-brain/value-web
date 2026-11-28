import { useMemo, useState, type ChangeEventHandler } from 'react'
import { ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Info, ListFilter, Search, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { Card } from '@/components/tremor/Card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  BOARD_LABEL, EXCHANGE_LABEL, INDEX_LABEL, STATUS_LABEL,
  filterSecurities, industryOptions, stockIndustry, type SecurityRow,
} from './securities'
import { useSecurities } from './useSecurities'
import './directory.css'

const PAGE_SIZE = 40
const EMPTY_ROWS: SecurityRow[] = []
const countFormat = new Intl.NumberFormat('zh-CN')
type OnSelect = (securityId: string, name: string) => void

function choices(label: string, entries: [string, string][]) {
  return [{ value: '', label }, ...entries.map(([value, name]) => ({ value, label: name }))]
}

function FilterSelect({ label, hideLabel = false, value, data, onChange }: {
  label: string
  hideLabel?: boolean
  value: string
  data: { label: string; value: string }[]
  onChange: ChangeEventHandler<HTMLSelectElement>
}) {
  return <label className="grid min-w-0 items-center gap-1.5">
    <span className={hideLabel ? 'sr-only' : 'text-xs font-medium text-slate-600'}>{label}</span>
    <span className="relative min-w-0">
      <select value={value} onChange={onChange}
        className="h-10 w-full appearance-none rounded-md border border-slate-200 bg-white px-3 pr-8 text-sm text-slate-900 shadow-xs focus-visible:outline-2 focus-visible:outline-indigo-500">
        {data.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <ChevronDown size={15} aria-hidden="true" className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-500" />
    </span>
  </label>
}

function SecuritiesTable({ rows, industrySource, onSelect }: {
  rows: SecurityRow[]
  industrySource: string
  onSelect: OnSelect
}) {
  return (
    <table className="directory-table" aria-label="A 股证券列表">
      <thead><tr>
        <th scope="col">股票</th>
        <th scope="col" className="directory-board">上市板块</th>
        <th scope="col">行业</th>
        <th scope="col" className="directory-area">地区</th>
        <th scope="col" className="directory-indices">指数成分</th>
        <th scope="col" className="directory-date">上市日期</th>
      </tr></thead>
      <tbody>{rows.map((row) => (
        <tr key={row.securityId}>
          <td>
            <button type="button" className="directory-stock" aria-label={`查看${row.name}详情`}
              onClick={() => onSelect(row.securityId, row.name)}>
              <span className="directory-stock-name">{row.name}<ArrowUpRight size={13} aria-hidden="true" /></span>
              <span className="directory-stock-meta"><span>{row.code}</span> · {EXCHANGE_LABEL[row.exchange] || row.exchange}
                {row.status && row.status !== 'listed' && <span className="directory-exception">{STATUS_LABEL[row.status] || row.status}</span>}
                {!row.status && <span className="directory-unknown">状态未知</span>}
              </span>
            </button>
          </td>
          <td className="directory-board">{BOARD_LABEL[row.board || ''] || '—'}</td>
          <td>
            {stockIndustry(row, industrySource)?.name || '—'}
            <details className="directory-row-details">
              <summary aria-label={`${row.name}的证券资料`}>资料</summary>
              <dl>
                <div><dt>地区</dt><dd>{row.areaName || '—'}</dd></div>
                <div><dt>上市日期</dt><dd>{row.listingDate || '—'}</dd></div>
                <div><dt>上市板块</dt><dd>{BOARD_LABEL[row.board || ''] || '—'}</dd></div>
                <div><dt>所属指数</dt><dd>{row.indexMemberships?.map((item) => item.name).join(' · ') || '—'}</dd></div>
              </dl>
            </details>
          </td>
          <td className="directory-area">{row.areaName || '—'}</td>
          <td className="directory-indices">{row.indexMemberships?.map((item) => item.name).join(' · ') || '—'}</td>
          <td className="directory-date">{row.listingDate || '—'}</td>
        </tr>
      ))}</tbody>
    </table>
  )
}

export default function DirectoryPage({ onSelect }: { onSelect: OnSelect }) {
  const catalog = useSecurities()
  const rows = catalog.data ?? EMPTY_ROWS
  const [params, setParams] = useSearchParams()
  const query = params.get('q') || ''
  const exchange = params.get('exchange') || ''
  const status = params.get('status') || ''
  const board = params.get('board') || ''
  const industrySource = params.get('industrySource') === 'exchange' ? 'exchange' : 'eastmoney'
  const industry = params.get('industry') || ''
  const areaName = params.get('area') || ''
  const indexCode = params.get('index') || ''
  const extraCount = [status, board, industry, areaName, indexCode, industrySource === 'exchange'].filter(Boolean).length
  const filteredByUser = Boolean(extraCount || query || exchange)
  const [expanded, setExpanded] = useState(extraCount > 0)

  function changeFilter(updates: Record<string, string>) {
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      next.delete('page')
      for (const [key, value] of Object.entries(updates)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      return next
    }, { replace: true, preventScrollReset: true })
  }

  function reset() {
    changeFilter({ q: '', exchange: '', status: '', board: '', industrySource: '', industry: '', area: '', index: '' })
  }

  const filtered = useMemo(() => filterSecurities(rows, query, exchange, status, {
    board, industrySource, industry, areaName, indexCode,
  }), [rows, query, exchange, status, board, industrySource, industry, areaName, indexCode])
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const requestedPage = Number(params.get('page'))
  const page = Number.isInteger(requestedPage) ? Math.min(totalPages, Math.max(1, requestedPage)) : 1
  const start = (page - 1) * PAGE_SIZE
  const visible = filtered.slice(start, start + PAGE_SIZE)
  function selectPage(value: number) {
    changeFilter({ page: value === 1 ? '' : String(value) })
    document.getElementById('directory-heading')?.scrollIntoView({ block: 'start' })
  }

  const summary = useMemo(() => {
    const areas = new Set<string>()
    const dates = new Map<string, string>()
    let coverage = 0
    for (const row of rows) {
      areas.add(row.areaName || '__missing')
      if (stockIndustry(row, industrySource)?.name) coverage++
      for (const item of row.indexMemberships || []) {
        if (item.snapshotDate > (dates.get(item.code) || '')) dates.set(item.code, item.snapshotDate)
      }
    }
    return {
      coverage, dates,
      industries: choices('全部行业', industryOptions(rows, industrySource)),
      areas: choices('全部地区', [...areas].sort((a,b) => a.localeCompare(b, 'zh-CN'))
        .map((area) => [area, area === '__missing' ? '未提供' : area])),
    }
  }, [rows, industrySource])
  const industryName = industrySource === 'exchange' ? '交易所官方门类' : '东方财富行业'

  return (
    <section className="securities-directory min-w-0" aria-labelledby="directory-heading">
      <header className="mb-6 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="scroll-mt-6 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl" id="directory-heading">A 股股票目录</h1>
        {catalog.data && <span className="text-sm text-slate-500">{countFormat.format(rows.length)} 只证券</span>}
      </header>
      <Card className="overflow-hidden p-0">
      <div className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-[minmax(150px,1fr)_auto_auto] sm:gap-3 sm:px-5">
        <div className="relative col-span-2 min-w-0 sm:col-span-1">
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute top-3 left-3.5 text-slate-400" />
          <Input className="h-10 bg-white pl-10" type="search" aria-label="搜索股票名称或代码"
            placeholder="搜索股票名称或代码" value={query} onChange={(event) => changeFilter({ q: event.currentTarget.value })} />
        </div>
        <FilterSelect hideLabel label="交易所" value={exchange}
          data={choices('全部交易所', Object.entries(EXCHANGE_LABEL))}
          onChange={(event) => changeFilter({ exchange: event.currentTarget.value })} />
        <Button variant="outline" className="h-10 bg-white"
          aria-expanded={expanded} aria-controls="directory-extra" onClick={() => setExpanded(!expanded)}>
          <ListFilter size={16} aria-hidden="true" />
          {extraCount ? `更多筛选 · ${extraCount}` : '更多筛选'}
          <ChevronDown size={14} aria-hidden="true" className={expanded ? 'rotate-180' : ''} />
        </Button>
      </div>
      <div className="mx-4 mb-4 grid grid-cols-2 gap-3 rounded-md bg-slate-50 p-3 sm:mx-5 md:grid-cols-3" id="directory-extra" hidden={!expanded}>
        <FilterSelect label="上市状态" value={status} data={choices('全部状态', Object.entries(STATUS_LABEL))}
          onChange={(event) => changeFilter({ status: event.currentTarget.value })} />
        <FilterSelect label="上市板块" value={board} data={choices('全部板块', Object.entries(BOARD_LABEL))}
          onChange={(event) => changeFilter({ board: event.currentTarget.value })} />
        <FilterSelect label="所属指数" value={indexCode} data={choices('全部指数', Object.entries(INDEX_LABEL).map(
          ([code, name]) => [code, catalog.data && !summary.dates.has(code) ? `${name}（暂无名单）` : name]))}
          onChange={(event) => changeFilter({ index: event.currentTarget.value })} />
        <FilterSelect label="行业口径" value={industrySource}
          data={[{ value: 'eastmoney', label: '东方财富行业' }, { value: 'exchange', label: '交易所官方门类' }]}
          onChange={(event) => changeFilter({ industrySource: event.currentTarget.value === 'eastmoney' ? '' : 'exchange', industry: '' })} />
        <FilterSelect label="行业" value={industry} data={summary.industries}
          onChange={(event) => changeFilter({ industry: event.currentTarget.value })} />
        <FilterSelect label="地区" value={areaName} data={summary.areas}
          onChange={(event) => changeFilter({ area: event.currentTarget.value })} />
      </div>
      {catalog.isPending ? <p className="directory-message" role="status">正在读取证券目录…</p> :
        catalog.isError && !catalog.data ? (
          <div className="directory-message" role="alert">
            <p>{catalog.error.message}</p>
            <Button variant="outline" size="sm" onClick={() => void catalog.refetch()}>重新读取</Button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pb-3 text-xs text-slate-600 sm:px-5">
              <span aria-live="polite">{filteredByUser ? `匹配 ${countFormat.format(filtered.length)} 只` : '沪深京股票'}</span>
              {indexCode && <span>{INDEX_LABEL[indexCode]} · 名单 {summary.dates.get(indexCode) || '未提供'}</span>}
              {filteredByUser && (
                <Button className="ml-auto h-6 text-xs" variant="ghost" size="sm" onClick={reset}><X aria-hidden="true" className="size-3" />
                  清除筛选
                </Button>
              )}
            </div>
            {visible.length ? <SecuritiesTable rows={visible} industrySource={industrySource} onSelect={onSelect} /> :
              <p className="directory-message" role="status">{rows.length ? '没有匹配的股票，试试其他代码或筛选条件。' : '证券目录暂无数据。'}</p>}
            {visible.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs text-slate-600 tabular-nums sm:px-5">
                <span>{countFormat.format(start + 1)}–{countFormat.format(start + visible.length)} / {countFormat.format(filtered.length)} 只</span>
                {totalPages > 1 && <nav aria-label="证券目录分页" className="flex items-center gap-1.5">
                  <Button variant="outline" size="icon" className="size-9" aria-label="上一页"
                    disabled={page === 1} onClick={() => selectPage(page - 1)}><ChevronLeft aria-hidden="true" /></Button>
                  <select aria-label="跳转页码" className="h-9 rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-800"
                    value={page} onChange={event => selectPage(Number(event.currentTarget.value))}>
                    {Array.from({ length: totalPages }, (_, idx) => <option key={idx} value={idx + 1}>{idx + 1} / {totalPages}</option>)}
                  </select>
                  <Button variant="outline" size="icon" className="size-9" aria-label="下一页"
                    disabled={page === totalPages} onClick={() => selectPage(page + 1)}><ChevronRight aria-hidden="true" /></Button>
                </nav>}
              </div>
            )}
            <details className="directory-provenance border-t border-slate-200 px-4 py-3 text-xs text-slate-600 sm:px-5">
              <summary><Info size={14} aria-hidden="true" />数据说明</summary>
              <p>{industryName}覆盖 {countFormat.format(summary.coverage)} / {countFormat.format(rows.length)} 只。</p>
              <dl>{Object.entries(INDEX_LABEL).map(([code, name]) => (
                <div key={code}><dt>{name}名单</dt><dd>{summary.dates.get(code) || '暂无快照'}</dd></div>
              ))}</dl>
            </details>
          </>
        )}
      </Card>
    </section>
  )
}
