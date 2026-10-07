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

// 폼에서 입력받는 부분 (집계/시스템 필드 제외)
export type CustomerInput = Omit<
  Customer,
  | 'customer_id'
  | 'created_at'
  | 'visit_count'
  | 'no_show_count'
  | 'cancel_count'
  | 'unpaid_amount'
  | 'unpaid_count'
  | 'credit_amount'
  | 'created_by_name'
  | 'updated_by_name'
>

export interface TreatmentHistory {
  history_id: string
  date: string
  service_name: string
  before_photos: string[]
  after_photos: string[]
  memo?: string
}

export interface PaymentHistory {
  payment_id: string
  date: string
  service_name: string
  amount: number
  paid_amount: number
  payment_method: 'cash' | 'card' | 'transfer' | 'unpaid'
  is_settled: boolean
}
