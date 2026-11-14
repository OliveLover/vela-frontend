import apiClient from '../../../api/client.ts'
import type {
  BookingGroup,
  CreateBookingGroupInput,
  PaymentHistoryItem,
  ProcessGroupPaymentInput,
  ProcessRefundInput,
  RefundHistoryItem,
} from '../types.ts'
import {
  toBooking,
  toPaymentHistoryItem,
  toRefundHistoryItem,
  type BookingResponseDto,
  type PaymentLineItemResponseDto,
  type RefundLineItemResponseDto,
} from './bookings.api.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

interface BookingGroupResponseDto {
  group_id: string
  bookings: BookingResponseDto[]
  payments: PaymentLineItemResponseDto[]
}

function toBookingGroup(dto: BookingGroupResponseDto, shopId: string): BookingGroup {
  return {
    group_id: dto.group_id,
    bookings: dto.bookings.map((b) => toBooking(b, shopId)),
    payments: dto.payments.map(toPaymentHistoryItem),
  }
}

export async function createBookingGroup(input: CreateBookingGroupInput, shopId: string): Promise<BookingGroup> {
  const { data } = await apiClient.post<ApiResponse<BookingGroupResponseDto>>('/booking-groups', {
    customer_id: input.customer_id,
    visits: input.visits.map((v) => ({
      service_id: v.service_id,
      shop_user_id: v.staff_id,
      date: v.date,
      start_time: v.start_time,
      end_time: v.end_time,
      note: v.note,
    })),
  })
  return toBookingGroup(data.data, shopId)
}

export async function processGroupPayment(
  groupId: string,
  input: ProcessGroupPaymentInput,
  shopId: string
): Promise<BookingGroup> {
  const { data } = await apiClient.post<ApiResponse<BookingGroupResponseDto>>(`/booking-groups/${groupId}/payments`, {
    per_booking: input.per_booking.map((v) => ({
      booking_id: v.booking_id,
      discount_amount: v.discount_amount,
      use_membership_id: v.use_membership_id,
      use_subscription_item_id: v.use_subscription_item_id,
      note: v.note,
    })),
    payments: input.payments.map((p) => ({ method: p.method.toUpperCase(), amount: p.amount })),
    updated_payments: (input.updated_payments ?? []).map((u) => ({
      payment_id: u.payment_id,
      method: u.method.toUpperCase(),
      amount: u.amount,
    })),
    deleted_payment_ids: input.deleted_payment_ids ?? [],
    apply_credit_amount: input.apply_credit_amount,
    note: input.note,
    reset_confirmation: input.reset_confirmation,
  })
  return toBookingGroup(data.data, shopId)
}

// 서비스별 메모 대신 방문(그룹) 전체에 메모 하나만 남길 때 씀 — 결제 흐름과 분리된 독립 저장
export async function updateBookingGroupNote(groupId: string, note: string): Promise<void> {
  await apiClient.patch<ApiResponse<{ group_id: string; note: string | null }>>(`/booking-groups/${groupId}`, { note })
}

// 그룹 자신의 카드/현금/계좌이체 결제 내역 조회 — 단건의 getPaymentHistory와 같은 역할
export async function getBookingGroupPayments(groupId: string): Promise<PaymentHistoryItem[]> {
  const { data } = await apiClient.get<ApiResponse<PaymentLineItemResponseDto[]>>(`/booking-groups/${groupId}/payments`)
  return data.data.map(toPaymentHistoryItem)
}

// 그룹 전체 환불(2026-10-11) — 서비스 하나만 부분 환불은 지원 안 하고, 그룹에 속한 예약 전부를
// 한 번에 환불함. 단건의 refundBooking과 같은 요청 모양을 그대로 재사용
export async function refundBookingGroup(groupId: string, req: ProcessRefundInput, shopId: string): Promise<BookingGroup> {
  const { data } = await apiClient.post<ApiResponse<BookingGroupResponseDto>>(`/booking-groups/${groupId}/refund`, {
    refunds: req.refunds.map((r) => ({ method: r.method.toUpperCase(), amount: r.amount })),
    credit_refund_amount: req.credit_refund_amount,
    note: req.note,
  })
  return toBookingGroup(data.data, shopId)
}

export async function getBookingGroupRefunds(groupId: string): Promise<RefundHistoryItem[]> {
  const { data } = await apiClient.get<ApiResponse<RefundLineItemResponseDto[]>>(`/booking-groups/${groupId}/refunds`)
  return data.data.map(toRefundHistoryItem)
}
