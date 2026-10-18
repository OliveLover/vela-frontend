import { useQuery } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import { getDashboard } from './dashboard.api.ts'

export function useDashboard(userId: string) {
  return useQuery({
    queryKey: qk.dashboard(userId),
    queryFn: getDashboard,
    enabled: !!userId,
  })
}
