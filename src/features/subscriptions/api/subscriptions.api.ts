import apiClient from '../../../api/client.ts'
import { toRefundHistoryItem, type RefundLineItemResponseDto } from '../../bookings/api/bookings.api.ts'
import type { PaymentLineItem, ProcessRefundInput, RefundHistoryItem } from '../../bookings/types.ts'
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

// 카드+현금처럼 나눠 낼 수 있어서 payments 배열로 보냄 — 합계가 상품 가격과 같아야 함(백엔드 검증).
// checkoutId는 수납 처리(CheckoutPage)에서 다른 구매와 한 번에 묶어 결제했을 때만 보냄
export async function purchaseSubscription(
  customerId: string,
  planId: string,
  payments: PaymentLineItem[],
  checkoutId?: string
): Promise<CustomerSubscription> {
  const { data } = await apiClient.post<ApiResponse<CustomerSubscriptionDto>>(
    `/customers/${customerId}/subscriptions`,
    {
      plan_id: planId,
      payments: payments.map((p) => ({ method: p.method.toUpperCase(), amount: p.amount })),
      checkout_id: checkoutId,
    }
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

// 구독 환불(2026-10-14) — 예약 환불과 같은 설계: 직원이 환불 방법·금액을 직접 고름. 백엔드는 구독에
// 속한 서비스 항목 수만큼 평탄화된 행을 돌려줌(CustomerSubscriptionOverview와 같은 모양)
export async function refundSubscription(
  subscriptionId: string,
  req: ProcessRefundInput
): Promise<CustomerSubscriptionOverview[]> {
  const { data } = await apiClient.post<ApiResponse<CustomerSubscriptionOverviewDto[]>>(
    `/subscriptions/${subscriptionId}/refund`,
    {
      refunds: req.refunds.map((r) => ({ method: r.method.toUpperCase(), amount: r.amount })),
      note: req.note,
    }
  )
  return data.data.map((dto) => ({
    ...dto,
    payment_method: dto.payment_method
      ? (dto.payment_method.toLowerCase() as SubscriptionPaymentMethod)
      : undefined,
  }))
}

export async function getSubscriptionRefunds(subscriptionId: string): Promise<RefundHistoryItem[]> {
  const { data } = await apiClient.get<ApiResponse<RefundLineItemResponseDto[]>>(
    `/subscriptions/${subscriptionId}/refunds`
  )
  return data.data.map(toRefundHistoryItem)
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
