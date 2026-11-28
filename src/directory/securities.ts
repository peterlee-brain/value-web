export type IndustryClassification = {
  code: string
  name: string
  source: string
  standard: string
  observedAt: string
}

export type IndexMembership = {
  code: string
  name: string
  source: string
  snapshotDate: string
  observedAt: string
}

export type SecurityRow = {
  securityId: string
  code: string
  exchange: string
  name: string
  status: string
  listingDate: string
  board?: string
  industrySource?: string
  industryStandard?: string
  industryCode?: string
  industryName?: string
  officialIndustry?: IndustryClassification
  areaName?: string
  profileObservedAt?: string
  indexMemberships?: IndexMembership[]
}

type SecuritiesResponse = {
  code?: number
  message?: string
  data?: {
    securities?: Array<{
      security_id?: string
      code?: string
      exchange?: string
      name?: string
      status?: string
      listing_date?: string
      board?: string
      industry_source?: string
      industry_standard?: string
      industry_code?: string
      industry_name?: string
      area_name?: string
      profile_observed_at?: string
      official_industry?: {
        code?: string
        name?: string
        source?: string
        standard?: string
        observed_at?: string
      }
      index_memberships?: Array<{
        index_code?: string
        index_name?: string
        source?: string
        snapshot_date?: string
        observed_at?: string
      }>
    }>
    next_page_token?: string
  }
}

export const EXCHANGE_LABEL: Record<string, string> = {
  XSHG: '上交所',
  XSHE: '深交所',
  XBSE: '北交所',
}
export const STATUS_LABEL: Record<string, string> = {
  listed: '在市',
  delisted: '退市',
  suspended: '停牌',
}
export const BOARD_LABEL: Record<string, string> = {
  main: '主板',
  star: '科创板',
  chi_next: '创业板',
  bse: '北交所',
  unknown: '未知',
}
export const INDEX_LABEL: Record<string, string> = {
  '000300': '沪深300',
  '000905': '中证500',
  '000852': '中证1000',
  '000510': '中证A500',
}

export type SecurityFilters = {
  board?: string
  industrySource?: string
  industry?: string
  areaName?: string
  indexCode?: string
}

export function securitiesUrl(pageToken = '', pageSize = 1000) {
  const params = new URLSearchParams({ page_size: String(pageSize) })
  if (pageToken) params.set('page_token', pageToken)
  return `/api/value/v1/value/securities?${params}`
}

export function displayName(name: string) {
  return name.replace(/\s+/g, '').trim()
}

export function securitiesFromPayload(payload: SecuritiesResponse) {
  const rows: SecurityRow[] = (payload.data?.securities ?? [])
    .map((row) => ({
      securityId: row.security_id ?? '',
      code: row.code ?? '',
      exchange: row.exchange ?? '',
      name: displayName(row.name ?? ''),
      status: row.status ?? '',
      listingDate: (row.listing_date ?? '').slice(0, 10),
      board: row.board ?? '',
      industrySource: row.industry_source ?? '',
      industryStandard: row.industry_standard ?? '',
      industryCode: row.industry_code ?? '',
      industryName: row.industry_name ?? '',
      areaName: row.area_name ?? '',
      profileObservedAt: row.profile_observed_at ?? '',
      officialIndustry: row.official_industry
        ? {
            code: row.official_industry.code ?? '',
            name: row.official_industry.name ?? '',
            source: row.official_industry.source ?? '',
            standard: row.official_industry.standard ?? '',
            observedAt: row.official_industry.observed_at ?? '',
          }
        : undefined,
      indexMemberships: (row.index_memberships ?? [])
        .filter((item) => item.index_code)
        .map((item) => ({
          code: item.index_code ?? '',
          name: item.index_name ?? INDEX_LABEL[item.index_code ?? ''] ?? '',
          source: item.source ?? '',
          snapshotDate: (item.snapshot_date ?? '').slice(0, 10),
          observedAt: item.observed_at ?? '',
        })),
    }))
    .filter((row) => row.securityId && row.code)
  return { rows, next: payload.data?.next_page_token ?? '' }
}

export async function fetchAllSecurities(
  fetcher: typeof fetch = fetch,
  signal?: AbortSignal
): Promise<SecurityRow[]> {
  const all: SecurityRow[] = []
  const seen = new Set<string>()
  let token = ''
  for (let page = 0; page < 100; page++) {
    if (seen.has(token)) throw new Error('股票目录分页异常，请重试')
    seen.add(token)
    const response = await fetcher(securitiesUrl(token), { signal })
    let payload: SecuritiesResponse
    try {
      payload = (await response.json()) as SecuritiesResponse
    } catch {
      throw new Error('股票目录没有读到')
    }
    if (!response.ok || payload.code !== 0) {
      throw new Error(payload.message || '股票目录没有读到')
    }
    const { rows, next } = securitiesFromPayload(payload)
    all.push(...rows)
    if (!next) return all
    token = next
  }
  throw new Error('股票目录分页异常，请重试')
}

export function stockIndustry(row: SecurityRow, source = 'eastmoney') {
  if (source === 'exchange') return row.officialIndustry
  if (row.industrySource !== 'eastmoney') return undefined
  return { code: row.industryCode ?? '', name: row.industryName ?? '' }
}

export function industryKey(industry?: { code: string; name: string }) {
  if (!industry?.name) return '__missing'
  return industry.code ? `code:${industry.code}` : `name:${industry.name}`
}

export function industryOptions(rows: SecurityRow[], source: string) {
  const names = new Map<string, string>()
  for (const row of rows) {
    const industry = stockIndustry(row, source)
    names.set(industryKey(industry), industry?.name || '未提供')
  }
  return [...names].sort((a, b) => a[1].localeCompare(b[1], 'zh-CN'))
}

export function filterSecurities(
  rows: SecurityRow[],
  query: string,
  exchange: string,
  status: string,
  filters: SecurityFilters = {}
) {
  const needle = query.replace(/\s+/g, '').trim().toLowerCase()
  return rows.filter((row) => {
    if (exchange && row.exchange !== exchange) return false
    if (status && row.status !== status) return false
    if (filters.board && row.board !== filters.board) return false
    if (filters.areaName && (row.areaName || '__missing') !== filters.areaName)
      return false
    if (
      filters.industry &&
      industryKey(stockIndustry(row, filters.industrySource)) !==
        filters.industry
    )
      return false
    if (
      filters.indexCode &&
      !row.indexMemberships?.some((item) => item.code === filters.indexCode)
    )
      return false
    if (!needle) return true
    return (
      row.code.toLowerCase().includes(needle) ||
      row.name.toLowerCase().includes(needle) ||
      row.securityId.toLowerCase().includes(needle)
    )
  })
}
