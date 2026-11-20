import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import type { DashboardGranularity } from '../types.ts'
import { getDashboard, getDashboardRangeStats, getStaffDashboard, getYearlyDashboard } from './dashboard.api.ts'

export function useDashboard(userId: string, granularity: DashboardGranularity, date: string) {
  return useQuery({
    queryKey: qk.dashboard(userId, granularity, date),
    queryFn: () => getDashboard(granularity, date),
    enabled: !!userId,
  })
}

// 연별 탭의 "여러 연도 겹쳐보기"용(월별 매출 그래프 + 월별 방문 고객수 그래프 둘 다 이걸 씀) —
// 선택된 연도 개수가 매번 달라서(1개~N개) 같은 훅을 반복 호출할 수 없어(Hooks 규칙 위반)
// useQueries로 처리. 반환값은 years와 같은 순서의 배열
export function useYearlyDashboardSeries(userId: string, years: number[]) {
  return useQueries({
    queries: years.map((year) => ({
      queryKey: qk.dashboardYearlyRevenue(userId, year),
      queryFn: () => getYearlyDashboard(year),
      enabled: !!userId,
    })),
  })
}

// 대시보드 "기간 조회"용 — 달력에서 범위를 둘 다 고르기 전엔(from/to 중 하나라도 없으면) 비활성.
// placeholderData로 이전 범위 결과를 유지해서, 범위를 바꿀 때마다 화면 전체가 비었다가 다시
// 채워지는 깜빡임 없이 새 데이터가 올 때까지 이전 내용을 그대로 보여줌(isFetching으로 로딩 중만 표시)
export function useDashboardRangeStats(userId: string, from: string | null, to: string | null) {
  return useQuery({
    queryKey: qk.dashboardRange(userId, from ?? '', to ?? ''),
    queryFn: () => getDashboardRangeStats(from as string, to as string),
    enabled: !!userId && !!from && !!to,
    placeholderData: keepPreviousData,
  })
}

export function useStaffDashboard(userId: string) {
  return useQuery({
    queryKey: qk.staffDashboard(userId),
    queryFn: getStaffDashboard,
    enabled: !!userId,
  })
}
