export type BookingStatus =
  | 'confirmed'
  | 'paid'
  | 'unpaid'
  | 'cancelled'
  | 'noshow'

export interface Booking {
  booking_id: string
  shop_id?: string // 어느 매장 예약인지 (WS 동기화 단위)
  date: string
  start_time: string
  end_time: string
  customer_id?: string // 실제 연결용 ID
  customer_name: string // 표시용 (비정규화)
  service_id?: string
  service_name: string
  staff_id?: string
  staff_name: string
  status: BookingStatus
  memo?: string
  amount?: number
  paid_amount?: number
  payment_method?: 'cash' | 'card' | 'transfer'
}
