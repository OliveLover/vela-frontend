import { statusLabel as bookingStatusLabel } from '../../../features/bookings/constants.ts'
import type { Booking } from '../../../features/bookings/types.ts'
import type { CreditTopUp } from '../../../features/customers/types.ts'
import type { CustomerMembershipOverview } from '../../../features/memberships/types.ts'
import type { CustomerSubscriptionOverview } from '../../../features/subscriptions/types.ts'

type BadgeVariant = 'info' | 'teal' | 'success' | 'warning' | 'neutral' | 'danger'

const bookingStatusVariant: Record<string, BadgeVariant> = {
  confirmed: 'info',
  in_progress: 'teal',
  paid: 'success',
  unpaid: 'warning',
  cancelled: 'neutral',
  noshow: 'danger',
  refunded: 'danger',
}

// 예약 결제, 회원권 구매, 정기구독 구매, 선결제 충전을 한 화면에서 날짜순으로 보여주기 위한
// 공통 모델. 'checkout' 종류(2026-10-14)는 같은 checkoutId를 가진 2개 이상의 행을 한 줄로 합친
// 합성 행 — 서버에서 안 오고 mergeByCheckoutId()가 화면에서 만들어냄
export interface PaymentHistoryRow {
  id: string
  kind: 'booking' | 'membership' | 'subscription' | 'credit' | 'checkout'
  // 환불 처리용(2026-10-10) — 'booking' 종류일 때만 있음. isGroupRow면 bookingId는 그룹 안 첫
  // 예약의 id일 뿐이라 환불 대상 식별에 쓸 수 없고, groupId(2026-10-11)로 그룹 전체를 환불함
  bookingId?: string
  isGroupRow?: boolean
  groupId?: string
  // 환불 처리용(2026-10-14) — 'membership'/'subscription' 종류일 때만 있음
  membershipId?: string
  subscriptionId?: string
  customerName: string
  customerPhone: string
  itemName: string
  // 결제 확인을 처음 누른 시점에 발급되는 "YYYYMMDD-순번" 수납번호(2026-10-10) — 예약 건만 있고,
  // 회원권/구독 구매 행은 없음(그 둘은 구매 즉시 확정이라 재수정/영수증 조회 개념이 없음)
  receiptNumber?: string
  // 정렬 기준(ISO) — 예약은 결제 확인 시각, 회원권/구독/크레딧은 구매·충전일시
  sortTime: string
  timeLabel: string
  card: number
  cash: number
  transfer: number
  credit: number
  membershipAmount: number
  subscriptionAmount: number
  discount: number
  statusLabel: string
  statusVariant: BadgeVariant
  staffName?: string
  note?: string
  // checkout_id가 같은 2개 이상의 구매를 한 번에 묶어 결제했을 때(2026-10-14) — 대부분 없음(null)
  checkoutId?: string
  // kind가 'checkout'인 합성 행에만 있음 — 묶인 원본 행들(상세보기에서 펼쳐 보여줄 때 씀)
  checkoutGroupRows?: PaymentHistoryRow[]
}

// 수납 이력은 결제 금액이 돈이 실제로 오간 기록이라 0원도 "무료"가 아니라 그대로 보여줘야 함
// (공용 formatPrice는 서비스/상품 가격표용이라 0원을 "무료"로 표시함)
export function formatAmount(amount: number): string {
  return amount > 0 ? `${amount.toLocaleString()}원` : '-'
}

// "결제일시"(결제 확인을 누른 시각)는 실제 시술 시점과 다를 수 있어서, 예약 건은 서비스가 실제
// 진행된 시간대(시작~종료)를 보여줌
function formatServiceTime(b: Booking): string {
  return `${new Date(b.date).toLocaleDateString('ko-KR')} ${b.start_time}~${b.end_time}`
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso)
  return `${d.toLocaleDateString('ko-KR')} ${d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}`
}

function methodAmount(b: Booking, method: 'card' | 'cash' | 'transfer'): number {
  return (b.payments ?? []).filter((p) => p.method === method).reduce((sum, p) => sum + p.amount, 0)
}

export function bookingToRow(b: Booking): PaymentHistoryRow {
  return {
    id: `booking-${b.booking_id}`,
    kind: 'booking',
    bookingId: b.booking_id,
    isGroupRow: b.is_group_row,
    groupId: b.booking_group_id,
    customerName: b.customer_name,
    customerPhone: b.customer_phone,
    itemName: b.service_name,
    receiptNumber: b.receipt_number,
    sortTime: b.paid_at ?? b.date,
    timeLabel: formatServiceTime(b),
    card: methodAmount(b, 'card'),
    cash: methodAmount(b, 'cash'),
    transfer: methodAmount(b, 'transfer'),
    credit: b.credit_delta && b.credit_delta > 0 ? b.credit_delta : 0,
    membershipAmount: b.membership_amount ?? 0,
    subscriptionAmount: b.subscription_amount ?? 0,
    discount: b.discount_amount,
    statusLabel: bookingStatusLabel[b.status],
    statusVariant: bookingStatusVariant[b.status] ?? 'neutral',
    staffName: b.staff_name || undefined,
    note: b.note || undefined,
    checkoutId: b.checkout_id,
  }
}

// 회원권/구독은 구매 시 결제수단이 하나로 정해지거나(카드/현금/계좌이체), 나눠 냈으면 null로
// 내려옴(장부 한 줄로는 분할 결제수단을 다 못 담음) — null이면 어느 컬럼에도 못 나눠서 전부 "-"
function singleMethodAmounts(method: string | undefined, amount: number) {
  return {
    card: method === 'card' ? amount : 0,
    cash: method === 'cash' ? amount : 0,
    transfer: method === 'transfer' ? amount : 0,
  }
}

export function membershipToRow(m: CustomerMembershipOverview): PaymentHistoryRow {
  return {
    id: `membership-${m.membership_id}`,
    kind: 'membership',
    membershipId: m.membership_id,
    customerName: m.customer_name,
    customerPhone: m.customer_phone,
    itemName: `${m.name} (회원권)`,
    sortTime: m.purchased_at,
    timeLabel: formatDateTime(m.purchased_at),
    ...singleMethodAmounts(m.payment_method, m.price_paid),
    credit: 0,
    membershipAmount: 0,
    subscriptionAmount: 0,
    discount: 0,
    statusLabel: m.is_refunded ? '환불' : '구매',
    statusVariant: m.is_refunded ? 'danger' : 'success',
    checkoutId: m.checkout_id,
  }
}

export function subscriptionToRow(s: CustomerSubscriptionOverview): PaymentHistoryRow {
  return {
    id: `subscription-${s.subscription_id}`,
    kind: 'subscription',
    subscriptionId: s.subscription_id,
    customerName: s.customer_name,
    customerPhone: s.customer_phone,
    itemName: `${s.name} (정기구독)`,
    sortTime: s.purchased_at,
    timeLabel: formatDateTime(s.purchased_at),
    ...singleMethodAmounts(s.payment_method, s.price_paid),
    credit: 0,
    membershipAmount: 0,
    subscriptionAmount: 0,
    discount: 0,
    statusLabel: s.is_refunded ? '환불' : '구매',
    statusVariant: s.is_refunded ? 'danger' : 'success',
    checkoutId: s.checkout_id,
  }
}

// "선결제 충전" 행(2026-10-14) — 회원권/구독처럼 결제수단이 하나(또는 혼합이면 null)
export function creditTopUpToRow(c: CreditTopUp): PaymentHistoryRow {
  return {
    id: `credit-${c.transaction_id}`,
    kind: 'credit',
    customerName: c.customer_name,
    customerPhone: c.customer_phone,
    itemName: '선결제 충전',
    sortTime: c.created_at,
    timeLabel: formatDateTime(c.created_at),
    ...singleMethodAmounts(c.method, c.amount),
    credit: 0,
    membershipAmount: 0,
    subscriptionAmount: 0,
    discount: 0,
    statusLabel: '충전',
    statusVariant: 'success',
    checkoutId: c.checkout_id,
  }
}

const kindCountLabel: Record<PaymentHistoryRow['kind'], string> = {
  booking: '서비스',
  membership: '회원권',
  subscription: '구독',
  credit: '선결제',
  checkout: '',
}

// checkout_id가 같은 2개 이상의 행을 "회원권 1개 + 서비스 1개"처럼 한 행으로 합침(2026-10-14) —
// BookingGroup이 서비스 여러 개를 한 행으로 합치는 것과 같은 목적이지만, 서로 다른 도메인(예약/
// 회원권/구독/크레딧) 행을 묶는 거라 서버가 아니라 화면에서(이미 여러 API로 따로 내려온 걸 합친
// 뒤) 후처리함. 금액 합계는 각 행의 card/cash/transfer/credit/membershipAmount/subscriptionAmount를
// 그대로 더하면 되고(필드별로 이미 올바르게 분류돼 있어서), 상태는 일괄 환불 개념이 없어서(각자
// 따로 환불) 항상 "결제"로만 표시 — 실제 환불 여부는 펼쳐서 봐야 함(묶음 자체엔 환불 버튼 없음)
export function mergeByCheckoutId(rows: PaymentHistoryRow[]): PaymentHistoryRow[] {
  const byCheckout = new Map<string, PaymentHistoryRow[]>()
  const standalone: PaymentHistoryRow[] = []
  for (const r of rows) {
    if (!r.checkoutId) {
      standalone.push(r)
      continue
    }
    const group = byCheckout.get(r.checkoutId) ?? []
    group.push(r)
    byCheckout.set(r.checkoutId, group)
  }

  const merged: PaymentHistoryRow[] = [...standalone]
  for (const [checkoutId, group] of byCheckout) {
    if (group.length < 2) {
      merged.push(...group)
      continue
    }
    const counts = new Map<PaymentHistoryRow['kind'], number>()
    for (const r of group) counts.set(r.kind, (counts.get(r.kind) ?? 0) + 1)
    const itemName = [...counts.entries()].map(([k, n]) => `${kindCountLabel[k]} ${n}개`).join(' + ')
    const first = group[0]
    merged.push({
      id: `checkout-${checkoutId}`,
      kind: 'checkout',
      checkoutId,
      checkoutGroupRows: group,
      customerName: first.customerName,
      customerPhone: first.customerPhone,
      itemName,
      receiptNumber: group.find((r) => r.receiptNumber)?.receiptNumber,
      sortTime: first.sortTime,
      timeLabel: first.timeLabel,
      card: group.reduce((sum, r) => sum + r.card, 0),
      cash: group.reduce((sum, r) => sum + r.cash, 0),
      transfer: group.reduce((sum, r) => sum + r.transfer, 0),
      credit: group.reduce((sum, r) => sum + r.credit, 0),
      membershipAmount: group.reduce((sum, r) => sum + r.membershipAmount, 0),
      subscriptionAmount: group.reduce((sum, r) => sum + r.subscriptionAmount, 0),
      discount: group.reduce((sum, r) => sum + r.discount, 0),
      statusLabel: '결제',
      statusVariant: 'info',
    })
  }
  return merged
}
