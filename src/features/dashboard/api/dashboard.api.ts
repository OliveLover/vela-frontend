import apiClient from '../../../api/client.ts'
import type { Dashboard, StaffDashboard } from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

export async function getDashboard(): Promise<Dashboard> {
  const { data } = await apiClient.get<ApiResponse<Dashboard>>('/dashboard')
  return data.data
}

export async function getStaffDashboard(): Promise<StaffDashboard> {
  const { data } = await apiClient.get<ApiResponse<StaffDashboard>>('/dashboard/staff')
  return data.data
}
