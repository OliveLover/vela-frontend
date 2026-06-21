import apiClient from '../../../api/client.ts'
import type { ShopSettings, UpdateShopSettingsRequest } from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

export async function getSettings(): Promise<ShopSettings> {
  const { data } = await apiClient.get<ApiResponse<ShopSettings>>('/shop/settings')
  return data.data
}

export async function updateSettings(req: UpdateShopSettingsRequest): Promise<ShopSettings> {
  const { data } = await apiClient.patch<ApiResponse<ShopSettings>>('/shop/settings', req)
  return data.data
}

export async function upsertHoliday(req: { date: string; reason: string }): Promise<void> {
  await apiClient.post('/shop/holidays', req)
}

export async function deleteHoliday(date: string): Promise<void> {
  await apiClient.delete(`/shop/holidays/${date}`)
}
