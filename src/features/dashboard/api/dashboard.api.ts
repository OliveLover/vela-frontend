import apiClient from '../../../api/client.ts'
import type { Dashboard, DashboardGranularity, RangeStats, StaffDashboard } from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

export async function getDashboard(granularity: DashboardGranularity, date: string): Promise<Dashboard> {
  const { data } = await apiClient.get<ApiResponse<Dashboard>>('/dashboard', { params: { granularity, date } })
  return data.data
}

// 연별 탭에서 여러 연도를 겹쳐 보기 위해 연도별로 각각 호출 — 월별 매출/방문 고객수 둘 다
// 같은 응답 안에 있어서(monthly_revenue_trend, monthly_visited_customer_trend) 한 번만 호출하고
// 프론트에서 필요한 필드를 각각 꺼내 씀(두 그래프 때문에 같은 걸 두 번 요청하지 않도록)
export async function getYearlyDashboard(year: number): Promise<Dashboard> {
  const { data } = await apiClient.get<ApiResponse<Dashboard>>('/dashboard', {
    params: { granularity: 'year', date: `${year}-01-01` },
  })
  return data.data
}

export async function getDashboardRangeStats(from: string, to: string): Promise<RangeStats> {
  const { data } = await apiClient.get<ApiResponse<RangeStats>>('/dashboard/range', { params: { from, to } })
  return data.data
}

export async function getStaffDashboard(): Promise<StaffDashboard> {
  const { data } = await apiClient.get<ApiResponse<StaffDashboard>>('/dashboard/staff')
  return data.data
}
