import apiClient from '../../../api/client.ts'
import { toRefundHistoryItem, type RefundLineItemResponseDto } from '../../bookings/api/bookings.api.ts'
import type { PaymentLineItem, ProcessRefundInput, RefundHistoryItem } from '../../bookings/types.ts'
import type {
  CustomerMembership,
  CustomerMembershipOverview,
  MembershipPaymentMethod,
  MembershipPlan,
  MembershipPlanInput,
  MembershipTransaction,
} from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

export async function getMembershipPlans(): Promise<MembershipPlan[]> {
  const { data } = await apiClient.get<ApiResponse<MembershipPlan[]>>('/membership-plans')
  return data.data
}

export async function createMembershipPlan(input: MembershipPlanInput): Promise<MembershipPlan> {
  const { name, type, service_id, price, granted_amount, granted_count, valid_days } = input
  const { data } = await apiClient.post<ApiResponse<MembershipPlan>>('/membership-plans', {
    name, type, service_id, price, granted_amount, granted_count, valid_days,
  })
  return data.data
}

export async function updateMembershipPlan(
  id: string,
  patch: Partial<MembershipPlan>
): Promise<MembershipPlan> {
  const { name, service_id, price, granted_amount, granted_count, valid_days, is_active } = patch
  const { data } = await apiClient.patch<ApiResponse<MembershipPlan>>(`/membership-plans/${id}`, {
    name, service_id, price, granted_amount, granted_count, valid_days, is_active,
  })
  return data.data
}

export async function deleteMembershipPlan(id: string): Promise<void> {
  await apiClient.delete(`/membership-plans/${id}`)
}

// 백엔드는 payment_method를 "CARD" 같은 대문자로 내려줌 — 프론트는 다른 결제수단 값들처럼 소문자로 통일
interface CustomerMembershipDto extends Omit<CustomerMembership, 'payment_method'> {
  payment_method?: string
}
function toCustomerMembership(dto: CustomerMembershipDto): CustomerMembership {
  return {
    ...dto,
    payment_method: dto.payment_method
      ? (dto.payment_method.toLowerCase() as MembershipPaymentMethod)
      : undefined,
  }
}

// 카드+현금처럼 나눠 낼 수 있어서 payments 배열로 보냄 — 합계가 상품 가격과 같아야 함(백엔드 검증).
// checkoutId는 수납 처리(CheckoutPage)에서 다른 구매와 한 번에 묶어 결제했을 때만 보냄
export async function purchaseMembership(
  customerId: string,
  planId: string,
  payments: PaymentLineItem[],
  checkoutId?: string
): Promise<CustomerMembership> {
  const { data } = await apiClient.post<ApiResponse<CustomerMembershipDto>>(
    `/customers/${customerId}/memberships`,
    {
      plan_id: planId,
      payments: payments.map((p) => ({ method: p.method.toUpperCase(), amount: p.amount })),
      checkout_id: checkoutId,
    }
  )
  return toCustomerMembership(data.data)
}

export async function getCustomerMemberships(customerId: string): Promise<CustomerMembership[]> {
  const { data } = await apiClient.get<ApiResponse<CustomerMembershipDto[]>>(
    `/customers/${customerId}/memberships`
  )
  return data.data.map(toCustomerMembership)
}

// 회원권 현황 페이지용 — 고객 하나가 아니라 매장 전체 회원권을 다 가져옴
interface CustomerMembershipOverviewDto extends Omit<CustomerMembershipOverview, 'payment_method'> {
  payment_method?: string
}
export async function getAllCustomerMemberships(): Promise<CustomerMembershipOverview[]> {
  const { data } = await apiClient.get<ApiResponse<CustomerMembershipOverviewDto[]>>('/memberships')
  return data.data.map((dto) => ({
    ...dto,
    payment_method: dto.payment_method
      ? (dto.payment_method.toLowerCase() as MembershipPaymentMethod)
      : undefined,
  }))
}

// "회원권·구독 조정" 화면용 — 유효기간(null이면 무기한) + 남은 금액/횟수를 한 번에 조정
export async function adjustCustomerMembership(
  membershipId: string,
  expiresAt: string | null,
  remainingValue: number
): Promise<CustomerMembershipOverview> {
  const { data } = await apiClient.patch<ApiResponse<CustomerMembershipOverviewDto>>(
    `/memberships/${membershipId}`,
    { expires_at: expiresAt, remaining_value: remainingValue }
  )
  const dto = data.data
  return {
    ...dto,
    payment_method: dto.payment_method
      ? (dto.payment_method.toLowerCase() as MembershipPaymentMethod)
      : undefined,
  }
}

// 회원권 환불(2026-10-14) — 예약 환불과 같은 설계: 직원이 환불 방법·금액을 직접 고름
export async function refundMembership(
  membershipId: string,
  req: ProcessRefundInput
): Promise<CustomerMembershipOverview> {
  const { data } = await apiClient.post<ApiResponse<CustomerMembershipOverviewDto>>(
    `/memberships/${membershipId}/refund`,
    {
      refunds: req.refunds.map((r) => ({ method: r.method.toUpperCase(), amount: r.amount })),
      note: req.note,
    }
  )
  const dto = data.data
  return {
    ...dto,
    payment_method: dto.payment_method
      ? (dto.payment_method.toLowerCase() as MembershipPaymentMethod)
      : undefined,
  }
}

export async function getMembershipRefunds(membershipId: string): Promise<RefundHistoryItem[]> {
  const { data } = await apiClient.get<ApiResponse<RefundLineItemResponseDto[]>>(
    `/memberships/${membershipId}/refunds`
  )
  return data.data.map(toRefundHistoryItem)
}

export async function getMembershipTransactions(
  customerId: string,
  membershipId: string
): Promise<MembershipTransaction[]> {
  const { data } = await apiClient.get<ApiResponse<MembershipTransaction[]>>(
    `/customers/${customerId}/memberships/${membershipId}/transactions`
  )
  return data.data
}
