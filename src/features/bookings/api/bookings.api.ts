import apiClient from '../../../api/client.ts'
import type {
  Booking,
  BookingPhoto,
  BookingStatus,
  CreateBookingInput,
  PaymentHistoryItem,
  PaymentLineItem,
  ProcessPaymentInput,
  ProcessRefundInput,
  RefundHistoryItem,
  UpdateBookingInput,
} from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

// 백엔드 GET/POST /bookings 응답 형태 (snake_case로 내려옴)
export interface BookingResponseDto {
  booking_id: string
  booking_number?: string | null
  customer_id: string
  customer_name: string
  customer_phone: string
  customer_birth_date?: string | null
  customer_gender?: 'MALE' | 'FEMALE' | null
  shop_user_id?: string | null
  staff_name?: string | null
  staff_role?: 'OWNER' | 'MANAGER' | 'STAFF' | null
  staff_picture_url?: string | null
  service_id?: string | null
  service_name: string
  date: string
  start_time: string
  end_time: string
  status: BookingStatus
  note: string | null
  total_amount: number
  discount_amount: number
  paid_amount: number
  unpaid_amount: number
  membership_id?: string | null
  membership_amount?: number
  subscription_item_id?: string | null
  subscription_amount?: number
  credit_delta?: number
  created_by_name?: string | null
  updated_by_name?: string | null
  paid_at?: string | null
  paid_by_name?: string | null
  receipt_number?: string | null
  payments?: PaymentLineItemResponseDto[]
  refunds?: RefundLineItemResponseDto[]
  booking_group_id?: string | null
  group_note?: string | null
  is_group_row?: boolean
  group_booking_ids?: string[]
  consultation_id?: string | null
  before_photos?: BookingPhoto[]
  after_photos?: BookingPhoto[]
  checkout_id?: string | null
}

// LocalTime이 "HH:mm:ss"로 내려올 수 있어 "HH:mm"로 통일
function toShortTime(time: string): string {
  return time.slice(0, 5)
}

// bookingGroups.api.ts에서도 그룹 안의 각 예약을 매핑할 때 재사용
export function toBooking(dto: BookingResponseDto, shopId: string): Booking {
  return {
    booking_id: dto.booking_id,
    booking_number: dto.booking_number ?? undefined,
    shop_id: shopId,
    date: dto.date,
    start_time: toShortTime(dto.start_time),
    end_time: toShortTime(dto.end_time),
    customer_id: dto.customer_id,
    customer_name: dto.customer_name,
    customer_phone: dto.customer_phone,
    customer_birth_date: dto.customer_birth_date ?? undefined,
    customer_gender: dto.customer_gender ?? undefined,
    service_id: dto.service_id ?? undefined,
    service_name: dto.service_name,
    staff_id: dto.shop_user_id ?? undefined,
    staff_name: dto.staff_name ?? '',
    staff_role: dto.staff_role ?? undefined,
    staff_picture_url: dto.staff_picture_url ?? null,
    status: dto.status,
    note: dto.note ?? '',
    total_amount: dto.total_amount,
    discount_amount: dto.discount_amount,
    paid_amount: dto.paid_amount,
    unpaid_amount: dto.unpaid_amount,
    membership_id: dto.membership_id ?? undefined,
    membership_amount: dto.membership_amount ?? 0,
    subscription_item_id: dto.subscription_item_id ?? undefined,
    subscription_amount: dto.subscription_amount ?? 0,
    credit_delta: dto.credit_delta ?? 0,
    created_by_name: dto.created_by_name ?? undefined,
    updated_by_name: dto.updated_by_name ?? undefined,
    paid_at: dto.paid_at ?? undefined,
    paid_by_name: dto.paid_by_name ?? undefined,
    receipt_number: dto.receipt_number ?? undefined,
    payments: dto.payments?.map(toPaymentHistoryItem),
    refunds: dto.refunds?.map(toRefundHistoryItem),
    booking_group_id: dto.booking_group_id ?? undefined,
    group_note: dto.group_note ?? undefined,
    is_group_row: dto.is_group_row ?? undefined,
    group_booking_ids: dto.group_booking_ids ?? undefined,
    consultation_id: dto.consultation_id ?? undefined,
    before_photos: dto.before_photos ?? undefined,
    after_photos: dto.after_photos ?? undefined,
    checkout_id: dto.checkout_id ?? undefined,
  }
}

export async function getBookings(shopId: string, from: string, to: string): Promise<Booking[]> {
  const { data } = await apiClient.get<ApiResponse<BookingResponseDto[]>>('/bookings', {
    params: { from, to },
  })
  return data.data.map((dto) => toBooking(dto, shopId))
}

export async function createBooking(input: CreateBookingInput): Promise<Booking> {
  const { data } = await apiClient.post<ApiResponse<BookingResponseDto>>('/bookings', {
    customer_id: input.customer_id,
    shop_user_id: input.staff_id,
    service_id: input.service_id,
    date: input.date,
    start_time: input.start_time,
    end_time: input.end_time,
    note: input.note,
    consultation_id: input.consultation_id,
  })
  return toBooking(data.data, input.shop_id ?? '')
}

export async function updateBooking(id: string, req: UpdateBookingInput): Promise<Booking> {
  const { data } = await apiClient.patch<ApiResponse<BookingResponseDto>>(`/bookings/${id}`, {
    shop_user_id: req.staff_id,
    service_id: req.service_id,
    date: req.date,
    start_time: req.start_time,
    end_time: req.end_time,
    status: req.status,
    note: req.note,
    total_amount: req.total_amount,
    paid_amount: req.paid_amount,
  })
  return toBooking(data.data, '')
}

export async function processPayment(id: string, req: ProcessPaymentInput): Promise<Booking> {
  const { data } = await apiClient.post<ApiResponse<BookingResponseDto>>(`/bookings/${id}/payments`, {
    total_amount: req.total_amount,
    discount_amount: req.discount_amount,
    payments: req.payments.map((p) => ({ method: p.method.toUpperCase(), amount: p.amount })),
    updated_payments: req.updated_payments.map((u) => ({
      payment_id: u.payment_id,
      method: u.method.toUpperCase(),
      amount: u.amount,
    })),
    deleted_payment_ids: req.deleted_payment_ids,
    note: req.note,
    reset_confirmation: req.reset_confirmation,
    apply_credit_amount: req.apply_credit_amount,
    use_membership_id: req.use_membership_id,
    use_subscription_item_id: req.use_subscription_item_id,
    checkout_id: req.checkout_id,
  })
  return toBooking(data.data, '')
}

// 백엔드 GET/PATCH/DELETE .../payments 응답의 수납 내역 한 줄
export interface PaymentLineItemResponseDto {
  payment_id: string
  method: string
  amount: number
  paid_at: string
}

export function toPaymentHistoryItem(dto: PaymentLineItemResponseDto): PaymentHistoryItem {
  return {
    payment_id: dto.payment_id,
    method: dto.method.toLowerCase() as PaymentLineItem['method'],
    amount: dto.amount,
    paid_at: dto.paid_at,
  }
}

export async function getPaymentHistory(bookingId: string): Promise<PaymentHistoryItem[]> {
  const { data } = await apiClient.get<ApiResponse<PaymentLineItemResponseDto[]>>(
    `/bookings/${bookingId}/payments`
  )
  return data.data.map(toPaymentHistoryItem)
}

export async function deleteBooking(id: string): Promise<void> {
  await apiClient.delete(`/bookings/${id}`)
}

// 백엔드 POST .../refund, GET .../refunds 응답의 환불 내역 한 줄
export interface RefundLineItemResponseDto {
  refund_id: string
  method: string
  amount: number
  refunded_by_name?: string | null
  note?: string | null
  refunded_at: string
}

export function toRefundHistoryItem(dto: RefundLineItemResponseDto): RefundHistoryItem {
  return {
    refund_id: dto.refund_id,
    method: dto.method.toLowerCase() as PaymentLineItem['method'],
    amount: dto.amount,
    refunded_by_name: dto.refunded_by_name ?? undefined,
    note: dto.note ?? undefined,
    refunded_at: dto.refunded_at,
  }
}

export async function refundBooking(id: string, req: ProcessRefundInput): Promise<Booking> {
  const { data } = await apiClient.post<ApiResponse<BookingResponseDto>>(`/bookings/${id}/refund`, {
    refunds: req.refunds.map((r) => ({ method: r.method.toUpperCase(), amount: r.amount })),
    credit_refund_amount: req.credit_refund_amount,
    note: req.note,
  })
  return toBooking(data.data, '')
}

export async function getBookingRefunds(bookingId: string): Promise<RefundHistoryItem[]> {
  const { data } = await apiClient.get<ApiResponse<RefundLineItemResponseDto[]>>(
    `/bookings/${bookingId}/refunds`
  )
  return data.data.map(toRefundHistoryItem)
}

// 수납 화면에서 "이 고객 미수금 예약이 뭐가 있지?" 찾을 때 씀 (전체 이력, 취소/노쇼 포함)
export async function getCustomerBookings(customerId: string): Promise<Booking[]> {
  const { data } = await apiClient.get<ApiResponse<BookingResponseDto[]>>(
    `/customers/${customerId}/bookings`
  )
  return data.data.map((dto) => toBooking(dto, ''))
}

// "예약 이력" 페이지용 — 매장 전체 예약 전부(날짜 범위 없음, 최근순)
export async function getBookingHistory(shopId: string): Promise<Booking[]> {
  const { data } = await apiClient.get<ApiResponse<BookingResponseDto[]>>('/bookings/history')
  return data.data.map((dto) => toBooking(dto, shopId))
}

// "수납 이력" 페이지용 — 결제 확인을 한 번이라도 누른 예약 전부(결제 처리 시점 최근순)
export async function getPaymentHistoryAll(shopId: string): Promise<Booking[]> {
  const { data } = await apiClient.get<ApiResponse<BookingResponseDto[]>>('/bookings/payment-history')
  return data.data.map((dto) => toBooking(dto, shopId))
}

// 고객 상세 "수납 이력" 탭용 — 위와 같지만 한 고객으로 좁힘
export async function getCustomerPaymentHistory(customerId: string): Promise<Booking[]> {
  const { data } = await apiClient.get<ApiResponse<BookingResponseDto[]>>(
    `/customers/${customerId}/payment-history`
  )
  return data.data.map((dto) => toBooking(dto, ''))
}
