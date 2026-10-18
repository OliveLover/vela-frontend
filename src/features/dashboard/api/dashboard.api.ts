import apiClient from '../../../api/client.ts'
import type { Dashboard } from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

export async function getDashboard(): Promise<Dashboard> {
  const { data } = await apiClient.get<ApiResponse<Dashboard>>('/dashboard')
  return data.data
}
