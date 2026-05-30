export type BookingStatus =
  | 'confirmed'
  | 'paid'
  | 'unpaid'
  | 'cancelled'
  | 'noshow'

export interface Booking {
  booking_id: string
  date: string
  start_time: string
  end_time: string
  customer_name: string
  service_name: string
  staff_name: string
  status: BookingStatus
  memo?: string
  amount?: number
  paid_amount?: number
  payment_method?: 'cash' | 'card' | 'transfer'
}
