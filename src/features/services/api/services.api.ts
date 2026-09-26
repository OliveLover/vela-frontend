import apiClient from '../../../api/client.ts'
import type { Service, ServiceInput } from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

const USE_MOCK = false

let mockServices: Service[] = [
  {
    service_id: '1',
    shop_id: 'shop-1',
    name: '커트',
    price: 30000,
    duration_minutes: 60,
    is_active: true,
    created_at: '2025-01-01',
  },
  {
    service_id: '2',
    shop_id: 'shop-1',
    name: '염색',
    price: 80000,
    duration_minutes: 120,
    is_active: true,
    created_at: '2025-01-01',
  },
  {
    service_id: '3',
    shop_id: 'shop-1',
    name: '파마',
    price: 100000,
    duration_minutes: 150,
    is_active: true,
    created_at: '2025-01-01',
  },
  {
    service_id: '4',
    shop_id: 'shop-1',
    name: '클리닉',
    price: 50000,
    duration_minutes: 60,
    is_active: false,
    created_at: '2025-01-01',
  },
]

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms))

export async function getServices(shopId: string): Promise<Service[]> {
  if (USE_MOCK) {
    await delay()
    return mockServices.filter((s) => s.shop_id === shopId)
  }
  const { data } = await apiClient.get<ApiResponse<Service[]>>('/services')
  return data.data
}

export async function createService(input: ServiceInput): Promise<Service> {
  if (USE_MOCK) {
    await delay()
    const created: Service = {
      ...input,
      service_id: String(Date.now()),
      created_at: new Date().toISOString(),
    }
    mockServices = [...mockServices, created]
    return created
  }
  // 백엔드는 생성 시 name/price/duration_minutes만 받음 (is_active는 항상 true로 시작)
  const { name, price, duration_minutes } = input
  const { data } = await apiClient.post<ApiResponse<Service>>('/services', {
    name, price, duration_minutes,
  })
  return data.data
}

export async function updateService(
  id: string,
  patch: Partial<Service>
): Promise<Service> {
  if (USE_MOCK) {
    await delay()
    mockServices = mockServices.map((s) =>
      s.service_id === id ? { ...s, ...patch } : s
    )
    return mockServices.find((s) => s.service_id === id)!
  }
  const { name, price, duration_minutes, is_active } = patch
  const { data } = await apiClient.patch<ApiResponse<Service>>(`/services/${id}`, {
    name, price, duration_minutes, is_active,
  })
  return data.data
}

export async function deleteService(id: string): Promise<void> {
  if (USE_MOCK) {
    await delay()
    mockServices = mockServices.filter((s) => s.service_id !== id)
    return
  }
  await apiClient.delete(`/services/${id}`)
}
