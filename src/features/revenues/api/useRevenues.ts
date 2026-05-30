import { useQuery } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import { getRevenues } from './revenues.api.ts'

export function useRevenues(shopId: string, from: string, to: string) {
  return useQuery({
    queryKey: [...qk.revenues.summary(shopId), from, to],
    queryFn: () => getRevenues(shopId, from, to),
    enabled: !!shopId,
  })
}
