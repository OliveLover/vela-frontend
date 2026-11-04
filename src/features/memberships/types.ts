export type MembershipType = 'AMOUNT' | 'COUNT'

export interface MembershipPlan {
  plan_id: string
  name: string
  type: MembershipType
  service_id?: string
  service_name?: string
  price: number
  // AMOUNT 타입만 사용
  granted_amount?: number
  // COUNT 타입만 사용
  granted_count?: number
  // 구매일로부터 유효 일수. 없으면 무기한
  valid_days?: number
  is_active: boolean
  // 연결된 서비스가 비활성화됐거나 삭제됐는지 — true면 "서비스가 종료되어 못 씁니다" 안내를 보여줌
  service_inactive: boolean
  created_at: string
  created_by_name?: string
  updated_by_name?: string
}

// 폼에서 입력받는 부분 (시스템 필드 제외)
export type MembershipPlanInput = Omit<
  MembershipPlan,
  'plan_id' | 'created_at' | 'service_name' | 'created_by_name' | 'updated_by_name' | 'service_inactive'
>

export type MembershipPaymentMethod = 'card' | 'cash' | 'transfer'

// 고객이 실제로 구매한 회원권(상품의 스냅샷)
export interface CustomerMembership {
  membership_id: string
  name: string
  type: MembershipType
  service_id?: string
  service_name?: string
  total_amount?: number
  remaining_amount?: number
  total_count?: number
  remaining_count?: number
  price_paid: number
  payment_method?: MembershipPaymentMethod
  purchased_at: string
  expires_at?: string
  is_expired: boolean
  // 환불 관련(2026-10-14) — 결제 모달의 회원권 차감 피커에서 환불된 회원권을 제외하는 용도
  refunded_at?: string
  is_refunded: boolean
  checkout_id?: string
}

// 회원권 현황 페이지(매장 전체 조회)용 — CustomerMembership에 고객 정보가 평탄화돼서 같이 옴
export interface CustomerMembershipOverview {
  membership_id: string
  customer_id: string
  customer_name: string
  customer_phone: string
  name: string
  type: MembershipType
  service_id?: string
  service_name?: string
  total_amount?: number
  remaining_amount?: number
  total_count?: number
  remaining_count?: number
  price_paid: number
  payment_method?: MembershipPaymentMethod
  purchased_at: string
  expires_at?: string
  is_expired: boolean
  updated_by_name?: string
  // 환불 관련(2026-10-14) — "수납 이력"/"회원권 이력" 화면에서 환불 상태를 보여주고 환불 버튼을 제어
  refunded_at?: string
  is_refunded: boolean
  checkout_id?: string
}

export interface MembershipTransaction {
  transaction_id: string
  booking_id?: string
  amount: number
  balance_after: number
  note?: string
  created_at: string
}
