import { useQuery } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import type { DashboardGranularity } from '../types.ts'
import { getDashboard, getStaffDashboard } from './dashboard.api.ts'

export function useDashboard(userId: string, granularity: DashboardGranularity, date: string) {
  return useQuery({
    queryKey: qk.dashboard(userId, granularity, date),
    queryFn: () => getDashboard(granularity, date),
    enabled: !!userId,
  })
}

export function useStaffDashboard(userId: string) {
  return useQuery({
    queryKey: qk.staffDashboard(userId),
    queryFn: getStaffDashboard,
    enabled: !!userId,
  })
}
