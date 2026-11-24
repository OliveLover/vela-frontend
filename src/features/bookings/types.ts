export type BookingStatus = 'confirmed' | 'in_progress' | 'paid' | 'unpaid' | 'cancelled' | 'noshow' | 'refunded'

export interface Booking {
  booking_id: string
  // 예약을 처음 등록한 시점에 발급되는 "YYYYMMDD-순번" 예약번호(2026-10-10) — 수납번호와는 별개
  // 순번이고, 결제 여부/재수정과 무관하게 계속 유지됨. 그룹 예약은 그룹 전체가 같은 값을 가짐
  booking_number?: string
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
  // 담당자 프로필 사진(2026-11-24) — 대시보드/캘린더 카드에서 이니셜 대신 보여줄 때 씀. 담당자가
  // 사진을 안 정했거나 미지정이면 없음
  staff_picture_url?: string | null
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
  // 결제 확인을 처음 누른 시점에 발급되는 "YYYYMMDD-순번" 수납번호(2026-10-10) — 그룹 예약은
  // 그룹 전체가 하나를 공유함. 아직 결제 전이면 없음
  receipt_number?: string
  payments?: PaymentHistoryItem[]
  // 환불 내역(2026-10-10) — 결제 내역과 마찬가지로 목록 조회에선 보통 비어있고, 환불 처리 응답/
  // GET /bookings/{id}/refunds 조회에서만 채워짐. 그룹 예약은 서비스 하나만 부분 환불은 안 되고
  // 그룹 전체를 한 번에 환불함(GET /booking-groups/{groupId}/refunds, 2026-10-11)
  refunds?: RefundHistoryItem[]
  // 한 방문·여러 서비스 그룹 예약용(2026-10-07) — 이 값이 있으면 그룹 결제 대상. 단건 예약은 없음
  booking_group_id?: string
  // 그룹 전체 메모(2026-10-08) — 서비스별 note와 별개, 그룹에 속한 모든 예약이 같은 값을 가짐
  group_note?: string
  // "수납 이력" 화면에서 같은 그룹 예약들을 서비스별로 안 쪼개고 한 줄로 합친 행인지(2026-10-09)
  // — true면 금액/서비스명 등은 그룹 전체 합산값이고, 상세보기는 group_booking_ids 전체가 대상
  is_group_row?: boolean
  group_booking_ids?: string[]
  // 이 예약이 어느 상담에서 나왔는지(2026-10-11) — 상담에서 "예약 잡기"로 만든 예약만 값이 있음
  consultation_id?: string
  // 수납 처리(CheckoutPage)에서 회원권/구독/크레딧과 한 번에 묶어 결제했을 때만 값이 있는 꼬리표
  // (2026-10-14) — booking_group_id(방문 단위 묶음)와는 완전히 별개 축
  checkout_id?: string
  // 시술 전/후 사진(2026-10-13) — 목록 조회에선 보통 비어있고, 고객별 예약 이력 조회
  // (GET /customers/{id}/bookings)에서만 채워짐
  before_photos?: BookingPhoto[]
  after_photos?: BookingPhoto[]
}

// 시술 전/후 사진 한 장(2026-10-13) — url은 S3 presigned URL이라 1시간 뒤 만료됨(재조회하면 새로 받음)
export interface BookingPhoto {
  photo_id: string
  type: 'BEFORE' | 'AFTER'
  url: string
}

// 매장 전체 시술 사진 갤러리의 카드 하나(방문=booking_group 단위, 2026-11-08)
export interface PhotoGalleryEntry {
  group_id: string
  customer_id: string
  customer_name: string
  service_names: string[]
  date: string
  before_photos: BookingPhoto[]
  after_photos: BookingPhoto[]
}

// 한 고객이 한 번 방문해서 시간/서비스/담당자가 각각 다른 여러 건을 한 번에 예약할 때 씀
export interface CreateBookingGroupVisitInput {
  service_id: string
  staff_id?: string
  date: string
  start_time: string
  end_time: string
  note?: string
}

export interface CreateBookingGroupInput {
  customer_id: string
  visits: CreateBookingGroupVisitInput[]
}

export interface BookingGroup {
  group_id: string
  bookings: Booking[]
  // 그룹 자체의 카드/현금/계좌이체 결제 내역(예약별로 안 쪼개짐, 2026-10-09)
  payments: PaymentHistoryItem[]
}

// 그룹 결제 화면에서 예약(서비스) 한 줄에 해당하는 할인/회원권/구독 선택. note는 이 예약 전용
// 메모. 저장된 결제 내역 수정/삭제는 더 이상 예약별이 아니라 ProcessGroupPaymentInput
// 최상위(그룹 단위)에 있음(2026-10-09)
export interface GroupPaymentVisitInput {
  booking_id: string
  discount_amount: number
  use_membership_id?: string
  use_subscription_item_id?: string
  note?: string
}

export interface ProcessGroupPaymentInput {
  per_booking: GroupPaymentVisitInput[]
  // 그룹 전체 합계에 대한 카드/현금/계좌이체 — 예약별로 쪼개지 않고 그룹 자신의 결제 내역으로
  // 그대로 저장됨
  payments: PaymentLineItem[]
  // 이미 저장된 그룹 결제 내역 중 이번에 고친 줄 / 지운 줄(단건 ProcessPaymentInput과 같은 역할)
  updated_payments?: PaymentLineUpdate[]
  deleted_payment_ids?: string[]
  apply_credit_amount?: number
  note?: string
  reset_confirmation?: boolean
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
  // 상담 상세에서 "예약 잡기"로 생성할 때만 보냄(2026-10-11) — 그 외엔 없음
  consultation_id?: string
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
  // 수납 처리(CheckoutPage)에서 회원권/구독/크레딧과 한 번에 묶어 결제했을 때만 보냄 — 일반 결제는 없음
  checkout_id?: string
}

export interface PaymentHistoryItem {
  payment_id: string
  method: PaymentMethod
  amount: number
  paid_at: string
}

// 환불 처리(2026-10-10) — 예약 결제 환불. 카드/현금/계좌이체는 직원이 결제수단·금액을 직접
// 고름(원래 낸 수단과 달라도 되고, 일부만 돌려줘도 됨 — 단 합계는 실제로 받은 금액을 못 넘음).
// 선결제(크레딧)로 낸 분만 따로 돌려줄 금액을 조정할 수 있음(기본 전액)
export interface ProcessRefundInput {
  refunds: PaymentLineItem[]
  credit_refund_amount?: number
  note?: string
}

export interface RefundHistoryItem {
  refund_id: string
  method: PaymentMethod
  amount: number
  refunded_by_name?: string
  note?: string
  refunded_at: string
}
