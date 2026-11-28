import { useQuery } from '@tanstack/react-query'
import { fetchAllSecurities } from './securities'

export function useSecurities() {
  return useQuery({
    queryKey: ['securities', 'directory'],
    queryFn: ({ signal }) => fetchAllSecurities(fetch, signal),
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  })
}
