import apiClient from '../../../api/client.ts'
import type { Customer, CustomerInput } from '../types.ts'

const USE_MOCK = true

let mockCustomers: Customer[] = [
  {
    customer_id: '1',
    shop_id: 'shop-1',
    name: '김민지',
    phone: '010-1234-5678',
    memo: '단골 고객, 커트 선호',
    visit_count: 12,
    no_show_count: 0,
    cancel_count: 1,
    unpaid_amount: 0,
    unpaid_count: 0,
    last_visited_at: '2026-05-10',
    is_blacklisted: false,
    created_at: '2025-01-15',
  },
  {
    customer_id: '2',
    shop_id: 'shop-1',
    name: '이수진',
    phone: '010-2345-6789',
    memo: '',
    visit_count: 3,
    no_show_count: 2,
    cancel_count: 1,
    unpaid_amount: 80000,
    unpaid_count: 1,
    last_visited_at: '2026-04-20',
    is_blacklisted: true,
    blacklist_reason: '노쇼 반복',
    created_at: '2025-03-01',
  },
  {
    customer_id: '3',
    shop_id: 'shop-1',
    name: '박지현',
    phone: '010-3456-7890',
    memo: '염색 알러지 있음',
    visit_count: 7,
    no_show_count: 0,
    cancel_count: 0,
    unpaid_amount: 30000,
    unpaid_count: 1,
    last_visited_at: '2026-05-18',
    is_blacklisted: false,
    created_at: '2025-02-10',
  },
]

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms))

export async function getCustomers(shopId: string): Promise<Customer[]> {
  if (USE_MOCK) {
    await delay()
    return mockCustomers.filter((c) => c.shop_id === shopId)
  }
  const { data } = await apiClient.get<Customer[]>('/customers', {
    params: { shop_id: shopId },
  })
  return data
}

export async function createCustomer(input: CustomerInput): Promise<Customer> {
  if (USE_MOCK) {
    await delay()
    const created: Customer = {
      ...input,
      customer_id: String(Date.now()),
      visit_count: 0,
      no_show_count: 0,
      cancel_count: 0,
      unpaid_amount: 0,
      unpaid_count: 0,
      created_at: new Date().toISOString(),
    }
    mockCustomers = [...mockCustomers, created]
    return created
  }
  const { data } = await apiClient.post<Customer>('/customers', input)
  return data
}

export async function updateCustomer(
  id: string,
  patch: Partial<Customer>
): Promise<Customer> {
  if (USE_MOCK) {
    await delay()
    mockCustomers = mockCustomers.map((c) =>
      c.customer_id === id ? { ...c, ...patch } : c
    )
    return mockCustomers.find((c) => c.customer_id === id)!
  }
  const { data } = await apiClient.patch<Customer>(`/customers/${id}`, patch)
  return data
}

export async function deleteCustomer(id: string): Promise<void> {
  if (USE_MOCK) {
    await delay()
    mockCustomers = mockCustomers.filter((c) => c.customer_id !== id)
    return
  }
  await apiClient.delete(`/customers/${id}`)
}
