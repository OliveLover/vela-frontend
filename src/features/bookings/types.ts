export type BookingStatus = 'confirmed' | 'in_progress' | 'paid' | 'unpaid' | 'cancelled' | 'noshow'

export interface Booking {
  booking_id: string
  shop_id: string
  date: string        // YYYY-MM-DD
  start_time: string  // HH:mm
  end_time: string    // HH:mm
  customer_id: string
  customer_name: string
  service_id?: string
  service_name: string
  staff_id?: string
  staff_name: string
  status: BookingStatus
  note: string
  total_amount: number
  discount_amount: number
  paid_amount: number
  unpaid_amount: number
}

export interface BookingFormData {
  date: string
  start_time: string
  end_time: string
  customer_name: string
  customer_id?: string
  service_name: string
  service_id?: string
  staff_name: string
  staff_id?: string
  status: BookingStatus
  note: string
  total_amount: number
}

export interface CreateBookingInput extends BookingFormData {
  shop_id?: string
}

export interface UpdateBookingInput {
  date: string
  start_time: string
  end_time: string
  service_name: string
  service_id?: string
  staff_name: string
  staff_id?: string
  status: BookingStatus
  note: string
  total_amount: number
  paid_amount: number
}

export type PaymentMethod = 'card' | 'cash' | 'transfer'

export interface PaymentLineItem {
  method: PaymentMethod
  amount: number
}

export interface PaymentLineUpdate {
  payment_id: string
  method: PaymentMethod
  amount: number
}

export interface ProcessPaymentInput {
  total_amount: number
  discount_amount: number
  payments: PaymentLineItem[]
  updated_payments: PaymentLineUpdate[]
  deleted_payment_ids: string[]
  note: string
  // '결제 삭제'(전체 삭제) 버튼에서만 true — 결제 내역 한 줄만 지우고 '결제 확인'을 누르는
  // 일반적인 경우와 구분해서, 후자는 결제 확인 자체는 유효하게(=미수금으로) 남도록 함
  reset_confirmation: boolean
  // 직원이 '선결제 잔액 사용'을 눌렀을 때만 보냄 — 자동 적용 안 함
  apply_credit_amount: number
}

export interface PaymentHistoryItem {
  payment_id: string
  method: PaymentMethod
  amount: number
  paid_at: string
}
