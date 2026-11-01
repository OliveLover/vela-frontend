import apiClient from '../../../api/client.ts'
import type { PaymentLineItem, PaymentMethod } from '../../bookings/types.ts'
import type { Customer, CreditTopUp, CustomerInput } from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

const USE_MOCK = false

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
    refund_count: 0,
    unpaid_amount: 0,
    unpaid_count: 0,
    credit_amount: 0,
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
    refund_count: 0,
    unpaid_amount: 80000,
    unpaid_count: 1,
    credit_amount: 0,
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
    refund_count: 0,
    unpaid_amount: 30000,
    unpaid_count: 1,
    credit_amount: 0,
    last_visited_at: '2026-05-18',
    is_blacklisted: false,
    created_at: '2025-02-10',
  },
]

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms))

// 백엔드가 아직 검색/필터 파라미터를 지원하지 않아 전체 목록만 받아옴 (필터링은 프론트에서 처리)
export async function getCustomers(): Promise<Customer[]> {
  if (USE_MOCK) {
    await delay()
    return [...mockCustomers]
  }
  const { data } = await apiClient.get<ApiResponse<Customer[]>>('/customers')
  return data.data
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
      refund_count: 0,
      unpaid_amount: 0,
      unpaid_count: 0,
      credit_amount: 0,
      created_at: new Date().toISOString(),
    }
    mockCustomers = [...mockCustomers, created]
    return created
  }
  // 백엔드는 생성 시 name/phone/memo/birth_date/gender만 받음 (블랙리스트는 별도 API)
  const { name, phone, memo, birth_date, gender } = input
  const { data } = await apiClient.post<ApiResponse<Customer>>('/customers', {
    name, phone, memo, birth_date, gender,
  })
  return data.data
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
  // 백엔드는 프로필 수정 시 name/phone/memo/birth_date/gender만 받음 (블랙리스트는 별도 API)
  const { name, phone, memo, birth_date, gender } = patch
  const { data } = await apiClient.patch<ApiResponse<Customer>>(`/customers/${id}`, {
    name, phone, memo, birth_date, gender,
  })
  return data.data
}

export async function deleteCustomer(id: string): Promise<void> {
  if (USE_MOCK) {
    await delay()
    mockCustomers = mockCustomers.filter((c) => c.customer_id !== id)
    return
  }
  await apiClient.delete(`/customers/${id}`)
}

// 예약과 무관하게 "지금 N원 선결제 충전" — 수납 화면용. 카드+현금처럼 나눠 낼 수 있어서
// payments 배열로 보냄(충전 금액 = 합계). checkoutId는 수납 처리에서 다른 구매와 한 번에 묶어
// 결제했을 때만 보냄
export async function addCredit(customerId: string, payments: PaymentLineItem[], checkoutId?: string): Promise<Customer> {
  const { data } = await apiClient.post<ApiResponse<Customer>>(`/customers/${customerId}/credit`, {
    payments: payments.map((p) => ({ method: p.method.toUpperCase(), amount: p.amount })),
    checkout_id: checkoutId,
  })
  return data.data
}

// "수납 이력" 화면의 "선결제 충전" 행 노출용 — 매장 전체 수동 충전 내역(2026-10-14)
interface CreditTopUpDto extends Omit<CreditTopUp, 'method'> {
  method?: string
}
export async function getAllCreditTopUps(): Promise<CreditTopUp[]> {
  const { data } = await apiClient.get<ApiResponse<CreditTopUpDto[]>>('/customers/credit-topups')
  return data.data.map((dto) => ({
    ...dto,
    method: dto.method ? (dto.method.toLowerCase() as PaymentMethod) : undefined,
  }))
}

// 블랙리스트 처리는 OWNER/MANAGER 권한만 필요해서 프로필 수정과 분리된 엔드포인트
export async function blacklistCustomer(
  id: string,
  isBlacklisted: boolean,
  reason?: string
): Promise<Customer> {
  if (USE_MOCK) {
    await delay()
    mockCustomers = mockCustomers.map((c) =>
      c.customer_id === id ? { ...c, is_blacklisted: isBlacklisted, blacklist_reason: reason } : c
    )
    return mockCustomers.find((c) => c.customer_id === id)!
  }
  const { data } = await apiClient.patch<ApiResponse<Customer>>(`/customers/${id}/blacklist`, {
    is_blacklisted: isBlacklisted,
    reason,
  })
  return data.data
}
