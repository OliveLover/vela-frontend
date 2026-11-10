import apiClient from '../../../api/client.ts'
import type { ShopActivity } from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

export async function getRecentActivities(): Promise<ShopActivity[]> {
  const { data } = await apiClient.get<ApiResponse<ShopActivity[]>>('/notifications')
  return data.data
}
