import apiClient from '../../../api/client.ts'
import type { PaymentLineItem } from '../../bookings/types.ts'
import type {
  CustomerSubscription,
  CustomerSubscriptionItem,
  CustomerSubscriptionOverview,
  SubscriptionPaymentMethod,
  SubscriptionPlan,
  SubscriptionPlanInput,
  SubscriptionTransaction,
} from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

export async function getSubscriptionPlans(): Promise<SubscriptionPlan[]> {
  const { data } = await apiClient.get<ApiResponse<SubscriptionPlan[]>>('/subscription-plans')
  return data.data
}

export async function createSubscriptionPlan(input: SubscriptionPlanInput): Promise<SubscriptionPlan> {
  const { name, price, duration_months, items } = input
  const { data } = await apiClient.post<ApiResponse<SubscriptionPlan>>('/subscription-plans', {
    name, price, duration_months, items,
  })
  return data.data
}

export async function updateSubscriptionPlan(
  id: string,
  patch: SubscriptionPlanInput
): Promise<SubscriptionPlan> {
  const { name, price, duration_months, items, is_active } = patch
  const { data } = await apiClient.patch<ApiResponse<SubscriptionPlan>>(`/subscription-plans/${id}`, {
    name, price, duration_months, items, is_active,
  })
  return data.data
}

export async function deleteSubscriptionPlan(id: string): Promise<void> {
  await apiClient.delete(`/subscription-plans/${id}`)
}

// 백엔드는 payment_method를 "CARD" 같은 대문자로 내려줌 — 프론트는 다른 결제수단 값들처럼 소문자로 통일
interface CustomerSubscriptionDto extends Omit<CustomerSubscription, 'payment_method'> {
  payment_method?: string
}
function toCustomerSubscription(dto: CustomerSubscriptionDto): CustomerSubscription {
  return {
    ...dto,
    payment_method: dto.payment_method
      ? (dto.payment_method.toLowerCase() as SubscriptionPaymentMethod)
      : undefined,
  }
}

// 카드+현금처럼 나눠 낼 수 있어서 payments 배열로 보냄 — 합계가 상품 가격과 같아야 함(백엔드 검증)
export async function purchaseSubscription(
  customerId: string,
  planId: string,
  payments: PaymentLineItem[]
): Promise<CustomerSubscription> {
  const { data } = await apiClient.post<ApiResponse<CustomerSubscriptionDto>>(
    `/customers/${customerId}/subscriptions`,
    { plan_id: planId, payments: payments.map((p) => ({ method: p.method.toUpperCase(), amount: p.amount })) }
  )
  return toCustomerSubscription(data.data)
}

export async function getCustomerSubscriptions(customerId: string): Promise<CustomerSubscription[]> {
  const { data } = await apiClient.get<ApiResponse<CustomerSubscriptionDto[]>>(
    `/customers/${customerId}/subscriptions`
  )
  return data.data.map(toCustomerSubscription)
}

// 정기구독 현황 페이지용 — 고객 하나가 아니라 매장 전체 구독 항목을 다 가져옴
interface CustomerSubscriptionOverviewDto extends Omit<CustomerSubscriptionOverview, 'payment_method'> {
  payment_method?: string
}
export async function getAllCustomerSubscriptions(): Promise<CustomerSubscriptionOverview[]> {
  const { data } = await apiClient.get<ApiResponse<CustomerSubscriptionOverviewDto[]>>('/subscriptions')
  return data.data.map((dto) => ({
    ...dto,
    payment_method: dto.payment_method
      ? (dto.payment_method.toLowerCase() as SubscriptionPaymentMethod)
      : undefined,
  }))
}

// "회원권·구독 조정" 화면용 — 구독의 유효기간을 직접 조정(회원권과 달리 무기한 없음, null 불가)
export async function adjustCustomerSubscriptionExpiry(
  subscriptionId: string,
  expiresAt: string
): Promise<CustomerSubscription> {
  const { data } = await apiClient.patch<ApiResponse<CustomerSubscriptionDto>>(
    `/subscriptions/${subscriptionId}`,
    { expires_at: expiresAt }
  )
  return toCustomerSubscription(data.data)
}

// "회원권·구독 조정" 화면용 — 구독 항목 하나의 남은 금액/횟수를 직접 조정
export async function adjustCustomerSubscriptionItem(
  itemId: string,
  remainingValue: number
): Promise<CustomerSubscriptionItem> {
  const { data } = await apiClient.patch<ApiResponse<CustomerSubscriptionItem>>(
    `/subscriptions/items/${itemId}`,
    { remaining_value: remainingValue }
  )
  return data.data
}

export async function getSubscriptionTransactions(
  customerId: string,
  subscriptionId: string,
  itemId: string
): Promise<SubscriptionTransaction[]> {
  const { data } = await apiClient.get<ApiResponse<SubscriptionTransaction[]>>(
    `/customers/${customerId}/subscriptions/${subscriptionId}/items/${itemId}/transactions`
  )
  return data.data
}
