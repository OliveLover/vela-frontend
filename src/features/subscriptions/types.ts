export type CycleUnit = 'WEEK' | 'MONTH'

export type SubscriptionItemType = 'AMOUNT' | 'COUNT'

export interface SubscriptionPlanItem {
  item_id: string
  // COUNT 타입만 있음 — AMOUNT 타입은 서비스에 안 묶임(회원권 금액형과 같은 패턴)
  service_id?: string
  // 서비스명(횟수형) 또는 직접 지은 이름(금액형) — 항상 있음
  service_name: string
  type: SubscriptionItemType
  // COUNT 타입만 사용
  count_per_cycle?: number
  // AMOUNT 타입만 사용
  amount_per_cycle?: number
  cycle_unit: CycleUnit
  // AMOUNT 타입만 의미 있음 — 꺼져있으면(기본값) 횟수형과 같은 이월 없음
  allow_rollover: boolean
  // allow_rollover가 true일 때만 사용
  rollover_cap_amount?: number
  // 연결된 서비스가 비활성화됐거나 삭제됐는지(이 항목만). 금액형(서비스 없음)은 항상 false
  service_inactive: boolean
}

// 서비스별(또는 금액형은 직접 지은 이름별) 주기/횟수(또는 금액) 구성 한 줄 입력(상품 생성/수정
// 폼에서 씀) — 저장 전엔 item_id가 없음
export interface SubscriptionPlanItemInput {
  // COUNT 타입만 필수
  service_id?: string
  // AMOUNT 타입만 필수 — 서비스가 없을 때 쓸 이름
  name?: string
  type: SubscriptionItemType
  count_per_cycle?: number
  amount_per_cycle?: number
  cycle_unit: CycleUnit
  allow_rollover: boolean
  rollover_cap_amount?: number
}

export interface SubscriptionPlan {
  plan_id: string
  name: string
  price: number
  // 구매일로부터 유효 개월수
  duration_months: number
  items: SubscriptionPlanItem[]
  is_active: boolean
  // 구성 항목 중 하나라도 연결된 서비스가 비활성화/삭제됐는지
  service_inactive: boolean
  created_at: string
  created_by_name?: string
  updated_by_name?: string
}

// 폼에서 입력받는 부분 (시스템 필드 제외, items는 서비스 id 기준 입력용으로 교체)
export type SubscriptionPlanInput = Omit<
  SubscriptionPlan,
  'plan_id' | 'created_at' | 'items' | 'created_by_name' | 'updated_by_name' | 'service_inactive'
> & {
  items: SubscriptionPlanItemInput[]
}

export type SubscriptionPaymentMethod = 'card' | 'cash' | 'transfer'

// 고객이 실제로 구매한 구독 항목 — 횟수형은 항상 이월 없이 주기마다 count_per_cycle로 리셋.
// 금액형은 allow_rollover에 따라 이월 없음(횟수형과 동일) 또는 이월 있음(상한 있어서 무한히 안 쌓임)
export interface CustomerSubscriptionItem {
  item_id: string
  service_id?: string
  service_name: string
  type: SubscriptionItemType
  count_per_cycle?: number
  amount_per_cycle?: number
  cycle_unit: CycleUnit
  allow_rollover: boolean
  rollover_cap_amount?: number
  remaining_count?: number
  remaining_amount?: number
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
  // 환불 관련(2026-10-14) — 결제 모달의 구독 차감 피커에서 환불된 구독을 제외하는 용도
  refunded_at?: string
  is_refunded: boolean
  checkout_id?: string
}

// 정기구독 현황 페이지(매장 전체 조회)용 — 한 구독에 서비스별 항목이 여러 개일 수 있어서
// 결제 모달의 구독 차감 피커(FlatSubscriptionItem)와 같은 방식으로 항목 하나당 한 줄로 평탄화해서 옴
export interface CustomerSubscriptionOverview {
  subscription_id: string
  item_id: string
  customer_id: string
  customer_name: string
  customer_phone: string
  name: string
  service_id?: string
  service_name: string
  type: SubscriptionItemType
  count_per_cycle?: number
  amount_per_cycle?: number
  cycle_unit: CycleUnit
  allow_rollover: boolean
  rollover_cap_amount?: number
  remaining_count?: number
  remaining_amount?: number
  next_refill_at: string
  price_paid: number
  payment_method?: SubscriptionPaymentMethod
  purchased_at: string
  expires_at: string
  is_expired: boolean
  updated_by_name?: string
  // 환불 관련(2026-10-14) — "수납 이력"/"정기구독 이력" 화면에서 환불 상태를 보여주고 환불 버튼을 제어
  refunded_at?: string
  is_refunded: boolean
  checkout_id?: string
}

export interface SubscriptionTransaction {
  transaction_id: string
  booking_id?: string
  amount: number
  balance_after: number
  note?: string
  created_at: string
}
