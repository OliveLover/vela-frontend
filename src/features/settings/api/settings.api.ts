import apiClient from '../../../api/client.ts'
import type { ShopSettings, UpdateShopBusinessInfoRequest, UpdateShopSettingsRequest } from '../types.ts'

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

export async function updateBusinessInfo(req: UpdateShopBusinessInfoRequest): Promise<ShopSettings> {
  const { data } = await apiClient.patch<ApiResponse<ShopSettings>>('/shop/settings/business', req)
  return data.data
}

export async function uploadBusinessDocument(file: File): Promise<ShopSettings> {
  const formData = new FormData()
  formData.append('file', file)
  const { data } = await apiClient.post<ApiResponse<ShopSettings>>(
    '/shop/settings/business-document',
    formData,
    { headers: { 'Content-Type': undefined } }
  )
  return data.data
}

export async function deleteBusinessDocument(): Promise<ShopSettings> {
  const { data } = await apiClient.delete<ApiResponse<ShopSettings>>('/shop/settings/business-document')
  return data.data
}
