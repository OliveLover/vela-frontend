export type CycleUnit = 'WEEK' | 'MONTH'

export interface SubscriptionPlanItem {
  item_id: string
  service_id: string
  service_name: string
  count_per_cycle: number
  cycle_unit: CycleUnit
}

// 서비스별 주기/횟수 구성 한 줄 입력(상품 생성/수정 폼에서 씀) — 저장 전엔 item_id가 없음
export interface SubscriptionPlanItemInput {
  service_id: string
  count_per_cycle: number
  cycle_unit: CycleUnit
}

export interface SubscriptionPlan {
  plan_id: string
  name: string
  price: number
  // 구매일로부터 유효 개월수
  duration_months: number
  items: SubscriptionPlanItem[]
  is_active: boolean
  created_at: string
}

// 폼에서 입력받는 부분 (시스템 필드 제외, items는 서비스 id 기준 입력용으로 교체)
export type SubscriptionPlanInput = Omit<SubscriptionPlan, 'plan_id' | 'created_at' | 'items'> & {
  items: SubscriptionPlanItemInput[]
}

export type SubscriptionPaymentMethod = 'card' | 'cash' | 'transfer'

// 고객이 실제로 구매한 구독 항목(이월 없이 주기마다 count_per_cycle로 리셋)
export interface CustomerSubscriptionItem {
  item_id: string
  service_id: string
  service_name: string
  count_per_cycle: number
  cycle_unit: CycleUnit
  remaining_count: number
  next_refill_at: string
}

// 고객이 실제로 구매한 구독(상품의 스냅샷)
export interface CustomerSubscription {
  subscription_id: string
  name: string
  price_paid: number
  payment_method?: SubscriptionPaymentMethod
  purchased_at: string
  expires_at: string
  is_expired: boolean
  items: CustomerSubscriptionItem[]
}

export interface SubscriptionTransaction {
  transaction_id: string
  booking_id?: string
  amount: number
  balance_after: number
  note?: string
  created_at: string
}
