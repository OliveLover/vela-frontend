export type BookingStatus = 'confirmed' | 'in_progress' | 'paid' | 'unpaid' | 'cancelled' | 'noshow'

export interface Booking {
  booking_id: string
  shop_id: string
  date: string        // YYYY-MM-DD
  start_time: string  // HH:mm
  end_time: string    // HH:mm
  customer_id: string
  customer_name: string
  // "예약 이력" 화면에서 동명이인 구별용으로 내려옴(2026-10-06) — phone은 고객 필수값이라 항상
  // 있고, birth_date는 고객 선택 입력이라 없을 수 있음
  customer_phone: string
  customer_birth_date?: string
  customer_gender?: 'MALE' | 'FEMALE'
  service_id?: string
  service_name: string
  staff_id?: string
  staff_name: string
  // 담당자 이름 앞에 직급 표시용으로 내려옴(2026-10-06) — 담당자 미지정이면 없음
  staff_role?: 'OWNER' | 'MANAGER' | 'STAFF'
  status: BookingStatus
  note: string
  total_amount: number
  discount_amount: number
  paid_amount: number
  unpaid_amount: number
  // 이 예약이 현재 사용 중인 회원권(있으면) — booking_payments엔 안 남는 회원권 차감을 결제
  // 모달 재조회 시 다시 보여주고 삭제(=리버스)도 가능하게 하려고 내려옴
  membership_id?: string
  membership_amount?: number
  // 구독도 같은 이유로 내려옴(이 예약이 현재 사용 중인 구독 항목)
  subscription_item_id?: string
  subscription_amount?: number
  // 이 예약이 고객 선결제 크레딧에 끼친 순영향(양수=소비, 음수=적립) — 같은 이유로 내려옴
  credit_delta?: number
  // "예약 이력" 그리드 맨 끝 컬럼용(2026-10-06) — 담당자(staff_name, 시술 맡는 직원)와 달리 이
  // 예약을 실제로 등록/수정한 사람. 기존 예약은 소급 기록이 없어 둘 다 없을 수 있음
  created_by_name?: string
  updated_by_name?: string
  // "수납 이력" 화면용(2026-10-07) — 결제가 처리된 시각/처리한 사람(메모 수정 등으론 안 바뀜) 및
  // 결제수단별 내역. getBookings/getBookingHistory 등 다른 조회에선 보통 비어있음
  paid_at?: string
  paid_by_name?: string
  payments?: PaymentHistoryItem[]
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
  // '수납 삭제'(전체 삭제) 버튼에서만 true — 수납 내역 한 줄만 지우고 '수납 확인'을 누르는
  // 일반적인 경우와 구분해서, 후자는 수납 확인 자체는 유효하게(=미수금으로) 남도록 함
  reset_confirmation: boolean
  // 직원이 '선결제 잔액 사용'을 눌렀을 때만 보냄 — 자동 적용 안 함
  apply_credit_amount: number
  // 직원이 '회원권 차감'으로 특정 회원권을 선택했을 때만 그 customer_membership id를 보냄
  use_membership_id?: string
  // 직원이 '구독 차감'으로 특정 구독 항목을 선택했을 때만 그 customer_subscription_item id를 보냄
  use_subscription_item_id?: string
}

export interface PaymentHistoryItem {
  payment_id: string
  method: PaymentMethod
  amount: number
  paid_at: string
}
