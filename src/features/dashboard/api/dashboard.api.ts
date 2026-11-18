import apiClient from '../../../api/client.ts'
import type { Dashboard, DashboardGranularity, StaffDashboard } from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

export async function getDashboard(granularity: DashboardGranularity, date: string): Promise<Dashboard> {
  const { data } = await apiClient.get<ApiResponse<Dashboard>>('/dashboard', { params: { granularity, date } })
  return data.data
}

export async function getStaffDashboard(): Promise<StaffDashboard> {
  const { data } = await apiClient.get<ApiResponse<StaffDashboard>>('/dashboard/staff')
  return data.data
}
