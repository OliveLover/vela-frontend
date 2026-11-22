import apiClient from '../../../../api/client.ts'
import type { Shop, ShopStaff } from '../types.ts'

interface ShopsResponse {
  items: Shop[]
  total: number
  page: number
  size: number
}

export async function getShops(params?: {
  page?: number
  size?: number
  name?: string
  is_active?: string
}): Promise<ShopsResponse> {
  const { data } = await apiClient.get<{ data: ShopsResponse }>('/admin/shops', { params })
  return data.data
}

export async function updateShop(id: string, patch: Partial<Shop>): Promise<Shop> {
  const { data } = await apiClient.patch<{ data: Shop }>(`/admin/shops/${id}`, patch)
  return data.data
}

export async function deleteShop(id: string): Promise<void> {
  await apiClient.delete(`/admin/shops/${id}`)
}

export async function getShopStaff(shopId: string): Promise<ShopStaff[]> {
  const { data } = await apiClient.get<{ data: ShopStaff[] }>(`/admin/shops/${shopId}/staff`)
  return data.data
}
