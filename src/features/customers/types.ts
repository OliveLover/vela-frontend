import type { PaymentMethod } from '../bookings/types.ts'

export type Gender = 'MALE' | 'FEMALE'

export interface Customer {
  customer_id: string
  shop_id?: string
  name: string
  phone: string
  memo?: string
  birth_date?: string
  gender?: Gender
  visit_count: number
  no_show_count: number
  cancel_count: number
  refund_count: number
  unpaid_amount: number
  unpaid_count: number
  // 초과결제/선결제로 쌓인 범용 크레딧 잔액 (회원권과 별개)
  credit_amount: number
  last_visited_at?: string
  is_blacklisted: boolean
  blacklist_reason?: string
  created_at: string
  created_by_name?: string
  updated_by_name?: string
}

// "수납 이력" 화면의 "선결제 충전" 행용(2026-10-14) — 고객 하나가 아니라 매장 전체 수동 충전
// 내역을 봄. 예약 결제로 자동 생성되는 크레딧 조정(초과분 적립 등)은 여기 안 포함됨
export interface CreditTopUp {
  transaction_id: string
  customer_id: string
  customer_name: string
  customer_phone: string
  amount: number
  balance_after: number
  method?: PaymentMethod
  note?: string
  checkout_id?: string
  created_at: string
}

// 폼에서 입력받는 부분 (집계/시스템 필드 제외)
export type CustomerInput = Omit<
  Customer,
  | 'customer_id'
  | 'created_at'
  | 'visit_count'
  | 'no_show_count'
  | 'cancel_count'
  | 'refund_count'
  | 'unpaid_amount'
  | 'unpaid_count'
  | 'credit_amount'
  | 'created_by_name'
  | 'updated_by_name'
>
