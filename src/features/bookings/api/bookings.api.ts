import apiClient from '../../../api/client.ts'
import type { Booking, BookingStatus, CreateBookingInput, ProcessPaymentInput, UpdateBookingInput } from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

// 백엔드 GET/POST /bookings 응답 형태 (snake_case로 내려옴)
interface BookingResponseDto {
  booking_id: string
  customer_id: string
  customer_name: string
  shop_user_id?: string | null
  staff_name?: string | null
  service_id?: string | null
  service_name: string
  date: string
  start_time: string
  end_time: string
  status: BookingStatus
  note: string | null
  total_amount: number
  paid_amount: number
  unpaid_amount: number
}

// LocalTime이 "HH:mm:ss"로 내려올 수 있어 "HH:mm"로 통일
function toShortTime(time: string): string {
  return time.slice(0, 5)
}

function toBooking(dto: BookingResponseDto, shopId: string): Booking {
  return {
    booking_id: dto.booking_id,
    shop_id: shopId,
    date: dto.date,
    start_time: toShortTime(dto.start_time),
    end_time: toShortTime(dto.end_time),
    customer_id: dto.customer_id,
    customer_name: dto.customer_name,
    service_id: dto.service_id ?? undefined,
    service_name: dto.service_name,
    staff_id: dto.shop_user_id ?? undefined,
    staff_name: dto.staff_name ?? '',
    status: dto.status,
    note: dto.note ?? '',
    total_amount: dto.total_amount,
    paid_amount: dto.paid_amount,
    unpaid_amount: dto.unpaid_amount,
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
    note: input.note,
  })
  return toBooking(data.data, input.shop_id ?? '')
}

export async function updateBooking(id: string, req: UpdateBookingInput): Promise<Booking> {
  const { data } = await apiClient.patch<ApiResponse<BookingResponseDto>>(`/bookings/${id}`, {
    shop_user_id: req.staff_id,
    service_id: req.service_id,
    date: req.date,
    start_time: req.start_time,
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
    payments: req.payments.map((p) => ({ method: p.method.toUpperCase(), amount: p.amount })),
    note: req.note,
  })
  return toBooking(data.data, '')
}

export async function deleteBooking(id: string): Promise<void> {
  await apiClient.delete(`/bookings/${id}`)
}
