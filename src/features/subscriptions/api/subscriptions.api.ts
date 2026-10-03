import apiClient from '../../../api/client.ts'
import type { PaymentLineItem } from '../../bookings/types.ts'
import type {
  CustomerSubscription,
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
