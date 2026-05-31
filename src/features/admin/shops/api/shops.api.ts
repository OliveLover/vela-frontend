import apiClient from '../../../../api/client.ts'
import type { Shop } from '../types.ts'

const USE_MOCK = true

let mockShops: Shop[] = [
  {
    shop_id: '1',
    name: '헤어샵 강남',
    is_active: true,
    plan_name: 'Basic',
    business_number: '123-45-67890',
    business_name: '헤어샵강남(주)',
    representative_name: '김철수',
    business_address: '서울시 강남구 테헤란로 123',
    business_type: '서비스업',
    business_item: '미용업',
    created_at: '2025-01-01',
  },
  {
    shop_id: '2',
    name: '뷰티살롱',
    is_active: true,
    plan_name: 'Pro',
    business_number: '234-56-78901',
    business_name: '뷰티살롱(주)',
    representative_name: '이영희',
    business_address: '서울시 마포구 홍대입구로 45',
    business_type: '서비스업',
    business_item: '미용업',
    created_at: '2025-02-01',
  },
  {
    shop_id: '3',
    name: '네일아트',
    is_active: false,
    plan_name: 'Free',
    created_at: '2025-03-01',
  },
]

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms))

export async function getShops(): Promise<Shop[]> {
  if (USE_MOCK) {
    await delay()
    return mockShops
  }
  const { data } = await apiClient.get<Shop[]>('/shops')
  return data
}

export async function updateShop(
  id: string,
  patch: Partial<Shop>
): Promise<Shop> {
  if (USE_MOCK) {
    await delay()
    mockShops = mockShops.map((s) =>
      s.shop_id === id ? { ...s, ...patch } : s
    )
    return mockShops.find((s) => s.shop_id === id)!
  }
  const { data } = await apiClient.patch<Shop>(`/shops/${id}`, patch)
  return data
}

export async function deleteShop(id: string): Promise<void> {
  if (USE_MOCK) {
    await delay()
    mockShops = mockShops.filter((s) => s.shop_id !== id)
    return
  }
  await apiClient.delete(`/shops/${id}`)
}
