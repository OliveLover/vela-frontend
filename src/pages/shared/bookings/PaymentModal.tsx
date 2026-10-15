import { useEffect, useRef, useState } from 'react'
import {
  MdAccountBalance,
  MdAccountBalanceWallet,
  MdAttachMoney,
  MdAutorenew,
  MdCardGiftcard,
  MdClose,
  MdCreditCard,
  MdSearch,
} from 'react-icons/md'
import type { IconType } from 'react-icons'
import Modal from '../../../components/ui/modal/Modal.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import DeleteConfirmInput from '../../../components/ui/deleteConfirmInput/DeleteConfirmInput.tsx'
import { usePaymentHistories } from '../../../features/bookings/api/useBookings.ts'
import { statusLabel } from '../../../features/bookings/constants.ts'
import {
  useBookingGroupPayments,
  useProcessGroupPayment,
  useUpdateBookingGroupNote,
} from '../../../features/bookings/api/useBookingGroups.ts'
import type {
  Booking,
  GroupPaymentVisitInput,
  PaymentHistoryItem,
  PaymentLineItem,
  PaymentLineUpdate,
  PaymentMethod,
  ProcessPaymentInput,
} from '../../../features/bookings/types.ts'
import { useBlacklistCustomer, useCustomers, useUpdateCustomer } from '../../../features/customers/api/useCustomers.ts'
import type { CustomerInput } from '../../../features/customers/types.ts'
import CustomerFormModal from '../customers/CustomerFormModal.tsx'
import { useCustomerMemberships, useMembershipTransactions } from '../../../features/memberships/api/useMemberships.ts'
import type { CustomerMembership } from '../../../features/memberships/types.ts'
import { useCustomerSubscriptions, useSubscriptionTransactions } from '../../../features/subscriptions/api/useSubscriptions.ts'
import type { CustomerSubscriptionItem } from '../../../features/subscriptions/types.ts'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import { toast } from '../../../store/toastStore.ts'
import styles from './PaymentModal.module.css'

// 구독 항목은 여러 구독(customer_subscriptions)에 걸쳐 있어서, 피커에 한 줄씩 보여주려고
// 어느 구독 소속인지(subscription_id/subscription_name/is_expired/is_refunded)를 같이 들고 다님
interface FlatSubscriptionItem extends CustomerSubscriptionItem {
  subscription_id: string
  subscription_name: string
  is_expired: boolean
  is_refunded: boolean
}

function formatMonthDay(iso: string): string {
  const d = new Date(iso)
  return `${d.getMonth() + 1}월 ${d.getDate()}일`
}

function toShortDate(date?: string): string {
  if (!date) return ''
  return new Date(date).toLocaleDateString('ko-KR')
}

const GENDER_SHORT: Record<string, { label: string; variant: 'info' | 'danger' }> = {
  MALE: { label: '남', variant: 'info' },
  FEMALE: { label: '여', variant: 'danger' },
}

// 만료됐거나(기간 지남) 환불됐거나 다 써서(잔액/횟수 0) 앞으로 영원히 못 쓰는 회원권 — 피커
// 기본 목록에서 뺌
function isMembershipDead(m: CustomerMembership): boolean {
  if (m.is_expired || m.is_refunded) return true
  const remaining = m.type === 'AMOUNT' ? (m.remaining_amount ?? 0) : (m.remaining_count ?? 0)
  return remaining <= 0
}

// 취소/노쇼된 서비스는 청구 대상이 아님 — 같은 방문의 다른 서비스는 그대로 결제 가능
function isPayableBooking(b: Booking): boolean {
  return b.status !== 'noshow' && b.status !== 'cancelled'
}

// 회원권/구독 차감 버튼이 서비스별 카드 없이 하나로 합쳐져 있어서, 항목을 고르면 어느 예약에
// 적용할지 자동으로 찾아야 함 — 횟수형(특정 서비스 전용)은 그 서비스가 있는 예약 중 아직 회원권이
// 안 붙은 것, 금액형(서비스 안 가림)은 아직 회원권이 안 붙은 예약 중 맨 앞 것을 씀(취소/노쇼는 제외)
function findMembershipTargetIndex(bookings: Booking[], visitStates: VisitState[], membership: CustomerMembership): number {
  if (membership.type === 'COUNT') {
    return bookings.findIndex((b, i) => isPayableBooking(b) && b.service_id === membership.service_id && !visitStates[i]?.membership)
  }
  return bookings.findIndex((b, i) => isPayableBooking(b) && !visitStates[i]?.membership)
}
function findSubscriptionTargetIndex(bookings: Booking[], visitStates: VisitState[], item: { service_id?: string }): number {
  if (item.service_id) {
    return bookings.findIndex((b, i) => isPayableBooking(b) && b.service_id === item.service_id && !visitStates[i]?.subscriptionItem)
  }
  return bookings.findIndex((b, i) => isPayableBooking(b) && !visitStates[i]?.subscriptionItem)
}

// 총 할인 금액을 서비스(예약)별로 순서대로 채워 넣음(결제수단 워터폴과 동일한 방식) — 서버엔
// 지금처럼 예약별 discount_amount로 그대로 보내지므로 백엔드는 전혀 안 바뀜
function distributeDiscount(totalDiscount: number, bookings: Booking[]): string[] {
  let remaining = totalDiscount
  return bookings.map((b) => {
    const cap = isPayableBooking(b) ? (b.total_amount ?? 0) : 0
    const take = Math.min(remaining, cap)
    remaining -= take
    return String(take)
  })
}

const MAX_LINES = 5
const MAX_AMOUNT = 10_000_000

function clampAmount(value: string): string {
  if (value === '') return value
  const num = Number(value)
  if (Number.isNaN(num)) return value
  if (num > MAX_AMOUNT) return String(MAX_AMOUNT)
  if (num < 0) return '0'
  return value
}

// 입력창엔 숫자만 저장하고, 화면엔 천단위 콤마를 붙여서 보여줌
function stripToDigits(value: string): string {
  return value.replace(/[^\d]/g, '')
}
function formatDisplay(raw: string): string {
  if (raw === '') return ''
  return Number(raw).toLocaleString()
}

// 수납 중인 서비스(예약) 한 건의 로컬 편집 상태 — 묶음 크기가 1이면 지금까지의 단건 결제와
// 완전히 동일하게 동작하고, 2개 이상이면 여러 장 보임(서비스/할인/회원권/구독/메모는 서비스별로
// 따로, 카드/현금/계좌이체/선결제 차감은 아래 공용 결제수단 섹션에서 묶음 전체 합계로 한 번에 입력)
interface VisitState {
  discount: string
  note: string
  membership: CustomerMembership | null
  membershipAmount: string
  subscriptionItem: FlatSubscriptionItem | null
  subscriptionAmount: string
  // 저장된 결제 내역의 수정/삭제는 '수납 확인'을 눌러야 서버에 반영되도록 로컬에만 들고 있음
  historyEdits: Record<string, string>
  deletedIds: string[]
}

function makeVisitState(b: Booking): VisitState {
  return {
    discount: String(b.discount_amount ?? 0),
    note: b.note ?? '',
    membership: null,
    membershipAmount: '0',
    subscriptionItem: null,
    subscriptionAmount: '0',
    historyEdits: {},
    deletedIds: [],
  }
}

interface PaymentLine {
  id: string
  method: PaymentMethod
  amount: string
}

const paymentMethods: { value: PaymentMethod; label: string; icon: IconType }[] = [
  { value: 'card', label: '카드', icon: MdCreditCard },
  { value: 'cash', label: '현금', icon: MdAttachMoney },
  { value: 'transfer', label: '계좌이체', icon: MdAccountBalance },
]

interface PaymentModalProps {
  isOpen: boolean
  onClose: () => void
  bookings: Booking[]
  // 묶음 크기가 1(=기존 단건)일 때만 호출됨 — 백엔드 입장에서 오늘과 완전히 동일한 단건
  // 결제/메모 경로를 그대로 탐. 2개 이상(그룹)이면 이 모달이 내부적으로
  // useProcessGroupPayment를 직접 호출함(기존 GroupPaymentModal과 동일한 방식)
  onConfirm: (bookingId: string, data: ProcessPaymentInput) => void
  onSaveMemo: (bookingId: string, note: string) => void
}

export default function PaymentModal({ isOpen, onClose, bookings, onConfirm, onSaveMemo }: PaymentModalProps) {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const shopId = (user ? getActiveShop(user)?.shop_id : undefined) ?? ''
  const canManage = user ? getActiveShop(user)?.role !== 'STAFF' : false
  const processGroupMut = useProcessGroupPayment(shopId)

  const { data: customerList = [] } = useCustomers(userId)
  const updateCustomerMut = useUpdateCustomer(userId)
  const blacklistCustomerMut = useBlacklistCustomer(userId)
  const customerId = bookings[0]?.customer_id
  const customerInfo = customerList.find((c) => c.customer_id === customerId)
  const [customerDetailOpen, setCustomerDetailOpen] = useState(false)
  const existingCredit = customerInfo?.credit_amount ?? 0
  const existingUnpaid = customerInfo?.unpaid_amount ?? 0
  // 미수금과 선결제 잔액을 따로 보여주면 "둘이 합치면 상쇄되는 거 아니야?"라는 혼란을 주므로,
  // 고객 상세와 같은 방식으로 순액 하나로만 보여줌(실제 상계는 여전히 '선결제 잔액 사용'
  // 입력으로 직원이 명시적으로 해야 함 — 이건 표시만 합친 것)
  const net = existingCredit - existingUnpaid
  const netLabel = net > 0 ? '선결제 잔액' : '미수금'
  const netAmount = Math.abs(net)

  const { data: memberships = [] } = useCustomerMemberships(isOpen ? customerId : undefined)
  const { data: subscriptions = [] } = useCustomerSubscriptions(isOpen ? customerId : undefined)
  const flatSubscriptionItems: FlatSubscriptionItem[] = subscriptions.flatMap((s) =>
    s.items.map((i) => ({
      ...i, subscription_id: s.subscription_id, subscription_name: s.name,
      is_expired: s.is_expired, is_refunded: s.is_refunded,
    }))
  )

  const bookingIds = bookings.map((b) => b.booking_id)
  const isGroup = bookings.length > 1
  const groupId = bookings[0]?.booking_group_id
  // 단건일 땐 지금처럼 예약 하나하나의 결제 내역을, 그룹일 땐 그룹 자신의 결제 내역(예약별로
  // 안 쪼개짐)을 조회 — 결제수단(카드/현금/계좌이체)은 이제 그룹 쪽에만 저장되기 때문
  const historyQueries = usePaymentHistories(isOpen && !isGroup ? bookingIds : [])
  const groupPaymentsQuery = useBookingGroupPayments(isOpen && isGroup ? groupId : undefined)

  const [visitStates, setVisitStates] = useState<VisitState[]>([])
  const [lines, setLines] = useState<PaymentLine[]>([])
  const [applyCredit, setApplyCredit] = useState('0')
  const [creditLineAdded, setCreditLineAdded] = useState(false)
  const [pickerTarget, setPickerTarget] = useState<{ kind: 'membership' | 'subscription' } | null>(null)
  const [unlocked, setUnlocked] = useState(false)
  const [showDeadMemberships, setShowDeadMemberships] = useState(false)
  const [confirmDeletePayment, setConfirmDeletePayment] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  // 서비스별 메모 대신 그룹(묶음 크기 2+) 전체에 하나만 두는 메모 — 단건일 땐 안 씀
  const [groupNote, setGroupNote] = useState('')
  const updateGroupNoteMut = useUpdateBookingGroupNote(shopId)
  // 그룹 자신의 저장된 결제 내역(카드/현금/계좌이체) 수정/삭제 — 단건의 visitStates[0].historyEdits/
  // deletedIds와 같은 역할인데, 예약이 아니라 그룹 레벨이라 따로 둠
  const [groupHistoryEdits, setGroupHistoryEdits] = useState<Record<string, string>>({})
  const [groupDeletedIds, setGroupDeletedIds] = useState<string[]>([])

  const groupKey = bookingIds.join(',')
  // 회원권/구독은 비동기로 도착하는 목록에서 '이미 쓰고 있던 것'을 찾아 복원해야 하므로,
  // 예약별로 한 번만 시도하도록 ref로 추적(단건 PaymentModal의 기존 패턴을 예약 개수만큼 일반화)
  const membershipInitRef = useRef<boolean[]>([])
  const subscriptionInitRef = useRef<boolean[]>([])
  // StrictMode(개발 모드)는 effect를 두 번 호출하는데, 그 사이에 이 reset effect가 또 한 번
  // 돌면 회원권/구독 복원 effect가 막 채워놓은 값을 다시 날려버림(복원 effect는 init ref로
  // "이미 했다"고 기억해서 두번째엔 재시도를 안 하니, 날아간 값이 영영 복구가 안 됨) — 같은
  // isOpen+groupKey로 또 불리면 더 이상 리셋하지 않도록 막음(BookingFormModal의 wasOpenRef와 동일 패턴)
  const wasResetForRef = useRef<string | null>(null)

  useEffect(() => {
    if (!isOpen) { wasResetForRef.current = null; return }
    const resetKey = `${isOpen}:${groupKey}`
    if (wasResetForRef.current === resetKey) return
    wasResetForRef.current = resetKey
    setVisitStates(bookings.map(makeVisitState))
    setGroupNote(bookings[0]?.group_note ?? '')
    setGroupHistoryEdits({})
    setGroupDeletedIds([])
    const ownPreviousCreditTotal = bookings.reduce((s, b) => s + Math.max(b.credit_delta ?? 0, 0), 0)
    setLines([])
    setApplyCredit(ownPreviousCreditTotal > 0 ? String(ownPreviousCreditTotal) : '0')
    setCreditLineAdded(ownPreviousCreditTotal > 0)
    setPickerTarget(null)
    setUnlocked(false)
    setShowDeadMemberships(false)
    setConfirmDeletePayment(false)
    setDeleteConfirmText('')
    setCustomerDetailOpen(false)
    membershipInitRef.current = bookings.map(() => false)
    subscriptionInitRef.current = bookings.map(() => false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, groupKey])

  useEffect(() => {
    // isOpen이 deps에 없으면, 재오픈 시 membershipInitRef는 새로 초기화되는데 memberships
    // 쿼리 데이터가 캐시돼서 참조가 안 바뀌면 이 effect가 다시 안 돌아서 복원이 영영 안 됨.
    // ref 변경은 반드시 setVisitStates 업데이터 밖(effect 본문)에서 해야 함 — StrictMode가
    // 업데이터 함수를 "순수성 검증"하려고 두 번 호출하는데, 안에서 ref를 변경하면 두 번째(실제
    // 반영되는) 호출에서 "이미 했다"고 보고 복원을 건너뛰어서 복원값이 통째로 날아가 버림
    if (!isOpen || memberships.length === 0) return
    const updates: Record<number, { membership: CustomerMembership; membershipAmount: string }> = {}
    bookings.forEach((b, i) => {
      if (membershipInitRef.current[i]) return
      membershipInitRef.current[i] = true
      if (!b.membership_id) return
      const existing = memberships.find((m) => m.membership_id === b.membership_id)
      if (existing) updates[i] = { membership: existing, membershipAmount: String(b.membership_amount ?? 0) }
    })
    if (Object.keys(updates).length === 0) return
    setVisitStates((prev) => prev.map((state, i) => (updates[i] ? { ...state, ...updates[i] } : state)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, memberships, groupKey])

  useEffect(() => {
    if (!isOpen || subscriptions.length === 0) return
    const updates: Record<number, { subscriptionItem: FlatSubscriptionItem; subscriptionAmount: string }> = {}
    bookings.forEach((b, i) => {
      if (subscriptionInitRef.current[i]) return
      subscriptionInitRef.current[i] = true
      if (!b.subscription_item_id) return
      let found: FlatSubscriptionItem | undefined
      for (const s of subscriptions) {
        const existing = s.items.find((it) => it.item_id === b.subscription_item_id)
        if (existing) {
          found = {
            ...existing, subscription_id: s.subscription_id, subscription_name: s.name,
            is_expired: s.is_expired, is_refunded: s.is_refunded,
          }
          break
        }
      }
      if (found) updates[i] = { subscriptionItem: found, subscriptionAmount: String(b.subscription_amount ?? 0) }
    })
    if (Object.keys(updates).length === 0) return
    setVisitStates((prev) => prev.map((state, i) => (updates[i] ? { ...state, ...updates[i] } : state)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, subscriptions, groupKey])
  // 즉시 닫혀가는 모달에 빈 배열이 잠깐 전달되는 경우(부모 쪽 파생값이 null로 꺼지는 타이밍) 방어
  if (bookings.length === 0) return null

  // 그룹 저장 결제내역(로컬 수정/삭제 반영) 총액 — 결제수단(카드/현금/계좌이체)은 이제 그룹에만
  // 쪼개지지 않고 저장됨
  const groupSavedTotal = isGroup
    ? (groupPaymentsQuery.data ?? [])
        .filter((h) => !groupDeletedIds.includes(h.payment_id))
        .reduce((sum, h) => sum + (h.payment_id in groupHistoryEdits ? Number(groupHistoryEdits[h.payment_id]) || 0 : h.amount), 0)
    : 0
  const groupHistoryLoaded = !isGroup || groupPaymentsQuery.data !== undefined

  const billedAmounts = bookings.map((b, i) => {
    if (!isPayableBooking(b)) return 0
    const state = visitStates[i] ?? makeVisitState(b)
    const discountNum = Number(state.discount) || 0
    return Math.max((b.total_amount ?? 0) - discountNum, 0)
  })

  // 그룹은 회원권/구독 한도를 "이미 카드로 받은 돈"과 무관하게 서비스 원래 청구액(billedAmount)
  // 기준으로 먼저 계산해야 함 — 그룹 결제수단은 예약별로 쪼개져 저장되지 않아서 "이 예약이 이미
  // 얼마 받았는지"는 예약 순서대로 나눈 추정치일 뿐인데, 그 추정치로 한도부터 깎아버리면 "이미
  // 카드로 다 받은 걸로 계산된" 예약엔 나중에 회원권/구독을 추가로 못 쓰게 되는 모순이 생김
  // (백엔드 processGroupPayment와 동일한 순서 — 회원권/구독 먼저, 그 다음 기존+신규 결제수단 워터폴)
  const groupDeductions = bookings.map((b, i) => {
    if (!isPayableBooking(b)) {
      return { membershipMax: 0, appliedMembership: 0, subscriptionMax: 0, appliedSubscription: 0, netDue: 0 }
    }
    const state = visitStates[i] ?? makeVisitState(b)
    const billedAmount = billedAmounts[i]

    const ownPreviousMembershipAmount =
      state.membership && b.membership_id === state.membership.membership_id ? (b.membership_amount ?? 0) : 0
    const membershipMax = !state.membership
      ? 0
      : state.membership.type === 'AMOUNT'
        ? Math.min((state.membership.remaining_amount ?? 0) + ownPreviousMembershipAmount, billedAmount)
        : billedAmount
    const appliedMembership = !state.membership
      ? 0
      : state.membership.type === 'AMOUNT'
        ? Math.min(Number(state.membershipAmount) || 0, membershipMax)
        : membershipMax
    const dueAfterMembership = Math.max(billedAmount - appliedMembership, 0)

    const ownPreviousSubscriptionAmount =
      state.subscriptionItem && b.subscription_item_id === state.subscriptionItem.item_id ? (b.subscription_amount ?? 0) : 0
    const subscriptionMax = !state.subscriptionItem
      ? 0
      : state.subscriptionItem.type === 'AMOUNT'
        ? Math.min((state.subscriptionItem.remaining_amount ?? 0) + ownPreviousSubscriptionAmount, dueAfterMembership)
        : dueAfterMembership
    const appliedSubscription = !state.subscriptionItem
      ? 0
      : state.subscriptionItem.type === 'AMOUNT'
        ? Math.min(Number(state.subscriptionAmount) || 0, subscriptionMax)
        : subscriptionMax
    const netDue = Math.max(dueAfterMembership - appliedSubscription, 0)

    return { membershipMax, appliedMembership, subscriptionMax, appliedSubscription, netDue }
  })
  // 그룹에 이미 저장돼 있던 결제줄 합계를, 회원권/구독 차감까지 끝낸 netDue[]에 예약 순서대로
  // 워터폴로 채워서 "이 예약이 이미 얼마나 커버됐는지"를 구함(백엔드와 동일한 순서/방식). 모든
  // 예약의 netDue를 다 채우고도 남는 금액이 있으면(예: 결제 후에 할인/구독을 늘려서 청구액이
  // 줄어든 경우) 특정 예약 몫이 아니라 그룹 레벨 초과분으로 따로 들고 있어야 함 — 아무 데도
  // 못 채웠다고 그냥 버리면 "카드로는 더 받았는데 수납 금액은 적게 표시"되는 금액 누락이 생김
  const groupExistingPaidWaterfall = groupDeductions.reduce<{ remaining: number; result: number[] }>(
    (acc, d) => {
      const take = Math.min(acc.remaining, d.netDue)
      return { remaining: acc.remaining - take, result: [...acc.result, take] }
    },
    { remaining: groupSavedTotal, result: [] }
  )
  const groupExistingPaidByIndex = groupExistingPaidWaterfall.result
  const groupExistingExcess = groupExistingPaidWaterfall.remaining

  // 예약(서비스)별로 할인 → 회원권 → 구독 순서로 적용한 뒤 남는 금액 계산(기존 단건 로직과 동일한
  // clamp 규칙) — 단건은 "저장된 내역 - 로컬 수정/삭제분"을 먼저 뺀 금액 기준으로, 그룹은 위에서
  // 계산해둔 회원권/구독 적용 결과와 역산한 existingPaid를 그대로 씀
  const perVisit = bookings.map((b, i) => {
    // 취소/노쇼된 서비스는 청구 대상이 아니라서 이 예약 몫은 전부 0원 처리(총합계·수납 계산에서
    // 자연히 빠짐) — 할인/회원권/구독 적용 대상에서도 제외됨
    if (!isPayableBooking(b)) {
      return {
        discountNum: 0, billedAmount: 0, existingPaid: 0, history: [] as PaymentHistoryItem[], historyLoaded: true,
        membershipMax: 0, appliedMembership: 0, subscriptionMax: 0, appliedSubscription: 0,
        remainingDue: 0,
      }
    }
    const state = visitStates[i] ?? makeVisitState(b)
    const billedAmount = billedAmounts[i]
    const discountNum = Number(state.discount) || 0

    if (isGroup) {
      const d = groupDeductions[i]
      const existingPaid = groupExistingPaidByIndex[i]
      return {
        discountNum, billedAmount, existingPaid, history: [] as PaymentHistoryItem[], historyLoaded: groupHistoryLoaded,
        membershipMax: d.membershipMax, appliedMembership: d.appliedMembership,
        subscriptionMax: d.subscriptionMax, appliedSubscription: d.appliedSubscription,
        remainingDue: Math.max(d.netDue - existingPaid, 0),
      }
    }

    const savedHistory = historyQueries[i]?.data ?? []
    const historyLoaded = historyQueries[i]?.data !== undefined
    const history = savedHistory
      .filter((h) => !state.deletedIds.includes(h.payment_id))
      .map((h) => ({ ...h, amount: h.payment_id in state.historyEdits ? Number(state.historyEdits[h.payment_id]) || 0 : h.amount }))
    const existingPaid = historyLoaded ? history.reduce((sum, h) => sum + h.amount, 0) : (b.paid_amount ?? 0)
    const dueBeforeMembership = Math.max(billedAmount - existingPaid, 0)

    // 재수정 시 이 예약이 전에 썼던 몫을 다시 더해줘야 상한이 안 깎여 보임(기존 단건 로직과 동일)
    const ownPreviousMembershipAmount =
      state.membership && b.membership_id === state.membership.membership_id ? (b.membership_amount ?? 0) : 0
    const membershipMax = !state.membership
      ? 0
      : state.membership.type === 'AMOUNT'
        ? Math.min((state.membership.remaining_amount ?? 0) + ownPreviousMembershipAmount, dueBeforeMembership)
        : dueBeforeMembership
    const appliedMembership = !state.membership
      ? 0
      : state.membership.type === 'AMOUNT'
        ? Math.min(Number(state.membershipAmount) || 0, membershipMax)
        : membershipMax
    const dueAfterMembership = Math.max(dueBeforeMembership - appliedMembership, 0)

    const ownPreviousSubscriptionAmount =
      state.subscriptionItem && b.subscription_item_id === state.subscriptionItem.item_id ? (b.subscription_amount ?? 0) : 0
    const subscriptionMax = !state.subscriptionItem
      ? 0
      : state.subscriptionItem.type === 'AMOUNT'
        ? Math.min((state.subscriptionItem.remaining_amount ?? 0) + ownPreviousSubscriptionAmount, dueAfterMembership)
        : dueAfterMembership
    const appliedSubscription = !state.subscriptionItem
      ? 0
      : state.subscriptionItem.type === 'AMOUNT'
        ? Math.min(Number(state.subscriptionAmount) || 0, subscriptionMax)
        : subscriptionMax
    const dueAfterSubscription = Math.max(dueAfterMembership - appliedSubscription, 0)

    return {
      discountNum, billedAmount, existingPaid, history, historyLoaded,
      membershipMax, appliedMembership, subscriptionMax, appliedSubscription,
      remainingDue: dueAfterSubscription,
    }
  })

  const groupRawTotal = bookings.reduce((sum, b) => sum + (isPayableBooking(b) ? (b.total_amount ?? 0) : 0), 0)
  const groupDiscountTotal = perVisit.reduce((sum, v) => sum + v.discountNum, 0)
  const groupBilledTotal = perVisit.reduce((sum, v) => sum + v.billedAmount, 0)
  const groupExistingPaid = perVisit.reduce((sum, v) => sum + v.existingPaid, 0)
  const groupMembershipTotal = perVisit.reduce((sum, v) => sum + v.appliedMembership, 0)
  const groupSubscriptionTotal = perVisit.reduce((sum, v) => sum + v.appliedSubscription, 0)
  // 정기권 할인(회원권+구독 차감)도 할인과 마찬가지로 '총합계' 자체를 줄이는 개념으로 보여주기 위해
  // 따로 뺀 순액 — 결제수단(카드/현금/계좌이체/선결제차감)은 이 순액만 채우면 되고, 수납 금액도
  // 실제로 받은 돈(정기권 차감분 제외)만 보여줌
  const groupNetTotal = groupBilledTotal - groupMembershipTotal - groupSubscriptionTotal
  const groupRemainingDue = perVisit.reduce((sum, v) => sum + v.remainingDue, 0)

  const totalLineCount = lines.length
  const linesTotal = lines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0)
  const totalPaidForGroup = groupExistingPaid + linesTotal + groupExistingExcess
  const ownPreviousCreditTotal = bookings.reduce((s, b) => s + Math.max(b.credit_delta ?? 0, 0), 0)
  const maxApplicableCredit = Math.min(existingCredit + ownPreviousCreditTotal, Math.max(groupRemainingDue - linesTotal, 0))
  const appliedCreditNum = Math.min(Number(applyCredit) || 0, maxApplicableCredit)
  const effectiveCovered = totalPaidForGroup + appliedCreditNum
  const newCreditFromExcess = Math.max(totalPaidForGroup - groupNetTotal, 0)
  const shortfall = Math.max(groupRemainingDue - linesTotal - appliedCreditNum, 0)

  // 수납 확인을 한 번이라도 거친 예약(완납이든 미수금이든)이 묶음 안에 하나라도 있으면 잠그고,
  // '수정 잠금 해제'를 눌러야 고칠 수 있음(단건 로직을 묶음 전체로 일반화)
  const isComplete = bookings.some((b) => b.status === 'paid' || b.status === 'unpaid')
  const locked = isComplete && !unlocked
  // 묶음 중 하나라도 쓴 회원권/구독이 그 사이 만료되거나 환불됐으면 잠금해제 자체를 막음
  // (기존 단건 로직과 동일, 2026-10-14에 환불 체크 추가)
  const appliedMembershipExpired = bookings.some((b) => {
    const m = b.membership_id ? memberships.find((m) => m.membership_id === b.membership_id) : undefined
    return !!m?.is_expired || !!m?.is_refunded
  })
  const appliedSubscriptionExpired = bookings.some((b) => {
    const i = b.subscription_item_id ? flatSubscriptionItems.find((i) => i.item_id === b.subscription_item_id) : undefined
    return !!i?.is_expired || !!i?.is_refunded
  })
  const unlockBlockedByExpiry = appliedMembershipExpired || appliedSubscriptionExpired
  const canResetPayment =
    isComplete || historyQueries.some((q) => (q.data?.length ?? 0) > 0) || (isGroup && (groupPaymentsQuery.data?.length ?? 0) > 0)

  const updateVisit = (index: number, patch: Partial<VisitState>) => {
    setVisitStates((prev) => prev.map((v, i) => (i === index ? { ...v, ...patch } : v)))
  }

  const addLine = (method: PaymentMethod) => {
    if (totalLineCount >= MAX_LINES) {
      toast.warning(`결제 수단은 최대 ${MAX_LINES}개까지만 나눠 추가할 수 있어요`)
      return
    }
    const remaining = Math.max(groupRemainingDue - linesTotal, 0)
    setLines((prev) => [...prev, { id: crypto.randomUUID(), method, amount: remaining > 0 ? String(remaining) : '' }])
  }
  const removeLine = (id: string) => setLines((prev) => prev.filter((l) => l.id !== id))
  const updateLineAmount = (id: string, amount: string) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, amount: clampAmount(stripToDigits(amount)) } : l)))
  }

  const addCreditLine = () => {
    if (creditLineAdded) {
      toast.warning('이미 선결제 차감 줄이 있어요. 금액을 고치려면 그 줄에서 직접 수정해주세요')
      return
    }
    if (maxApplicableCredit <= 0) {
      toast.warning(existingCredit <= 0 ? '선결제 잔액이 없어요' : '이미 전부 결제돼서 쓸 선결제 잔액이 없어요')
      return
    }
    setCreditLineAdded(true)
    setApplyCredit(String(maxApplicableCredit))
  }
  const removeCreditLine = () => {
    setCreditLineAdded(false)
    setApplyCredit('0')
  }

  const selectMembership = (membership: CustomerMembership, index: number) => {
    if (index < 0) return
    const b = bookings[index]
    const state = visitStates[index]
    const discountNum = Number(state.discount) || 0
    const dueBeforeMembership = Math.max((b.total_amount ?? 0) - discountNum - perVisit[index].existingPaid, 0)
    const amount = membership.type === 'AMOUNT' ? String(Math.min(membership.remaining_amount ?? 0, dueBeforeMembership)) : '0'
    updateVisit(index, { membership, membershipAmount: amount })
    setPickerTarget(null)
  }
  const removeMembershipLine = (index: number) => updateVisit(index, { membership: null, membershipAmount: '0' })
  const openMembershipPicker = () => {
    setShowDeadMemberships(false)
    setPickerTarget({ kind: 'membership' })
  }

  const selectSubscriptionItem = (item: FlatSubscriptionItem, index: number) => {
    if (index < 0) return
    updateVisit(index, { subscriptionItem: item, subscriptionAmount: String(item.remaining_amount ?? 0) })
    setPickerTarget(null)
  }
  const removeSubscriptionLine = (index: number) => updateVisit(index, { subscriptionItem: null, subscriptionAmount: '0' })

  const updateHistoryEdit = (index: number, paymentId: string, value: string) => {
    updateVisit(index, {
      historyEdits: { ...visitStates[index].historyEdits, [paymentId]: clampAmount(stripToDigits(value)) },
    })
  }
  const deleteHistoryRow = (index: number, paymentId: string) => {
    updateVisit(index, { deletedIds: [...visitStates[index].deletedIds, paymentId] })
  }

  const updateGroupHistoryEdit = (paymentId: string, value: string) => {
    setGroupHistoryEdits((prev) => ({ ...prev, [paymentId]: clampAmount(stripToDigits(value)) }))
  }
  const deleteGroupHistoryRow = (paymentId: string) => {
    setGroupDeletedIds((prev) => [...prev, paymentId])
  }

  // 결제 방법 박스에 보여줄 "저장된 결제 내역" — 그룹이면 그룹 자신의 결제줄(이미 안 쪼개짐),
  // 단건이면 지금처럼 그 예약의 결제줄
  const savedPaymentHistory = isGroup
    ? (groupPaymentsQuery.data ?? []).filter((h) => !groupDeletedIds.includes(h.payment_id))
    : (historyQueries[0]?.data ?? []).filter((h) => !(visitStates[0]?.deletedIds ?? []).includes(h.payment_id))

  const buildUpdatedPayments = (index: number): PaymentLineUpdate[] => {
    const state = visitStates[index]
    const savedHistory = historyQueries[index]?.data ?? []
    return savedHistory
      .filter((h) => !state.deletedIds.includes(h.payment_id) && h.payment_id in state.historyEdits)
      .map((h) => ({ payment_id: h.payment_id, method: h.method, amount: Number(state.historyEdits[h.payment_id]) || 0 }))
      .filter((u) => u.amount > 0 && u.amount !== savedHistory.find((h) => h.payment_id === u.payment_id)?.amount)
  }

  const buildGroupUpdatedPayments = (): PaymentLineUpdate[] => {
    const savedHistory = groupPaymentsQuery.data ?? []
    return savedHistory
      .filter((h) => !groupDeletedIds.includes(h.payment_id) && h.payment_id in groupHistoryEdits)
      .map((h) => ({ payment_id: h.payment_id, method: h.method, amount: Number(groupHistoryEdits[h.payment_id]) || 0 }))
      .filter((u) => u.amount > 0 && u.amount !== savedHistory.find((h) => h.payment_id === u.payment_id)?.amount)
  }

  const handleSaveVisitMemo = (index: number) => {
    onSaveMemo(bookings[index].booking_id, visitStates[index].note)
  }

  const handleSaveGroupMemo = () => {
    const groupId = bookings[0]?.booking_group_id
    if (!groupId) return
    updateGroupNoteMut.mutate({ groupId, note: groupNote })
  }

  // 고객 상세보기(돋보기 아이콘) 저장 — BookingFormModal의 고객 상세 저장과 동일한 패턴
  const handleUpdateCustomerDetail = (data: CustomerInput) => {
    if (!customerInfo) return
    updateCustomerMut.mutate({ id: customerInfo.customer_id, patch: data })
    if (
      canManage &&
      (data.is_blacklisted !== customerInfo.is_blacklisted || data.blacklist_reason !== customerInfo.blacklist_reason)
    ) {
      blacklistCustomerMut.mutate({
        id: customerInfo.customer_id,
        isBlacklisted: data.is_blacklisted,
        reason: data.blacklist_reason,
      })
    }
    setCustomerDetailOpen(false)
  }

  const handleConfirm = () => {
    const payments: PaymentLineItem[] = lines
      .filter((l) => (Number(l.amount) || 0) > 0)
      .map((l) => ({ method: l.method, amount: Number(l.amount) }))

    if (bookings.length === 1) {
      const b = bookings[0]
      const state = visitStates[0]
      onConfirm(b.booking_id, {
        total_amount: b.total_amount ?? 0,
        discount_amount: Number(state.discount) || 0,
        payments,
        updated_payments: buildUpdatedPayments(0),
        deleted_payment_ids: state.deletedIds,
        // 메모는 "메모 저장" 버튼으로만 저장 — 여기선 수납 내용만 다루도록 예약에 이미 저장된
        // 값을 그대로 다시 보냄(메모칸에 입력만 하고 저장은 안 누른 변경사항은 반영 안 됨)
        note: b.note ?? '',
        reset_confirmation: false,
        apply_credit_amount: appliedCreditNum,
        use_membership_id: state.membership ? state.membership.membership_id : undefined,
        use_subscription_item_id: state.subscriptionItem ? state.subscriptionItem.item_id : undefined,
      })
      onClose()
      return
    }

    if (!groupId) return
    const perBooking: GroupPaymentVisitInput[] = bookings.map((b, i) => ({
      booking_id: b.booking_id,
      // 취소/노쇼는 청구 대상이 아니라서, 백엔드가 그 예약 몫을 0원으로 계산하도록 금액 전체를
      // 할인으로 보냄(백엔드 로직은 그대로 두고 프론트에서만 "완전 할인" 처리)
      discount_amount: isPayableBooking(b) ? (Number(visitStates[i].discount) || 0) : (b.total_amount ?? 0),
      use_membership_id: isPayableBooking(b) && visitStates[i].membership ? visitStates[i].membership!.membership_id : undefined,
      use_subscription_item_id: isPayableBooking(b) && visitStates[i].subscriptionItem ? visitStates[i].subscriptionItem!.item_id : undefined,
      note: b.note ?? '',
    }))
    processGroupMut.mutate(
      {
        groupId,
        req: {
          per_booking: perBooking,
          payments,
          updated_payments: buildGroupUpdatedPayments(),
          deleted_payment_ids: groupDeletedIds,
          apply_credit_amount: appliedCreditNum,
          reset_confirmation: false,
        },
      },
      { onSuccess: () => onClose() }
    )
  }

  // 수납 전체 삭제: 묶음 안 모든 예약의 수납 내역/할인/메모를 지우고 예약 상태로 되돌림
  const handleDeleteAllPayments = () => {
    if (bookings.length === 1) {
      const b = bookings[0]
      onConfirm(b.booking_id, {
        total_amount: b.total_amount ?? 0,
        discount_amount: 0,
        payments: [],
        updated_payments: [],
        deleted_payment_ids: (historyQueries[0]?.data ?? []).map((h) => h.payment_id),
        note: '',
        reset_confirmation: true,
        apply_credit_amount: 0,
      })
      onClose()
      return
    }
    if (!groupId) return
    const perBooking: GroupPaymentVisitInput[] = bookings.map((b) => ({
      booking_id: b.booking_id,
      discount_amount: 0,
    }))
    processGroupMut.mutate(
      { groupId, req: { per_booking: perBooking, payments: [], apply_credit_amount: 0, note: '', reset_confirmation: true } },
      { onSuccess: () => onClose() }
    )
  }

  return (
    <>
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="수납 정보"
      size="lg"
      footer={
        confirmDeletePayment ? (
          <>
            <button
              className={styles.cancelBtn}
              onClick={() => { setConfirmDeletePayment(false); setDeleteConfirmText('') }}
            >
              취소
            </button>
            <button
              className={styles.confirmDeleteBtn}
              disabled={deleteConfirmText.trim() !== '삭제'}
              onClick={handleDeleteAllPayments}
            >
              삭제 확인
            </button>
          </>
        ) : (
          <>
            {canResetPayment && (
              <button className={styles.deleteBtn} onClick={() => setConfirmDeletePayment(true)}>
                삭제
              </button>
            )}
            <div style={{ flex: 1 }} />
            {locked ? (
              <button
                className={`${styles.confirmBtn} ${unlockBlockedByExpiry ? styles.confirmBtnMuted : ''}`}
                onClick={() => {
                  if (unlockBlockedByExpiry) {
                    toast.warning('만료된 회원권/구독이 적용된 결제라 수정할 수 없어요. 메모만 "메모 저장"으로 고칠 수 있어요')
                    return
                  }
                  setUnlocked(true)
                }}
              >
                수정 잠금 해제
              </button>
            ) : (
              <>
                <button className={styles.cancelBtn} onClick={onClose}>
                  취소
                </button>
                <button className={styles.confirmBtn} onClick={handleConfirm}>
                  수납 확인
                </button>
              </>
            )}
          </>
        )
      }
    >
      {confirmDeletePayment ? (
        <div className={styles.confirmBox}>
          <p className={styles.confirmText}>
            <strong>{bookings[0].customer_name}</strong>님의 {isGroup ? `서비스 ${bookings.length}건 ` : ''}수납 내역을 삭제하시겠습니까?
            <br />저장된 수납 내역과 할인, 수납 메모가 모두 지워지고 예약 상태로 돌아갑니다.
            <br />삭제된 수납 내역은 복구할 수 없습니다.
          </p>
          <DeleteConfirmInput expected="삭제" value={deleteConfirmText} onChange={setDeleteConfirmText} />
        </div>
      ) : (
      <>
      {isComplete && (
        <div className={styles.lockBanner}>
          <span>
            {locked
              ? (unlockBlockedByExpiry
                ? '만료된 회원권/구독이 적용된 결제라 수정할 수 없어요(메모만 가능)'
                : '수납 확인을 마친 예약이라 수정이 잠겨 있어요')
              : '수정 잠금이 해제됐어요'}
          </span>
        </div>
      )}
      <div className={styles.layout}>
        <div className={styles.form}>
          <div className={styles.bookingInfo}>
            {bookings[0].booking_number && (
              <div className={styles.infoRow}>
                <span className={styles.infoLabel}>예약번호</span>
                <span className={styles.infoValue}>{bookings[0].booking_number}</span>
              </div>
            )}
            {bookings[0].receipt_number && (
              <div className={styles.infoRow}>
                <span className={styles.infoLabel}>수납번호</span>
                <span className={styles.infoValue}>{bookings[0].receipt_number}</span>
              </div>
            )}
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>고객명</span>
              <span className={styles.infoValue}>
                {bookings[0].customer_name}
                <button
                  type="button"
                  className={styles.customerMemoIconBtn}
                  aria-label="고객 상세 보기"
                  onClick={() => setCustomerDetailOpen(true)}
                >
                  <MdSearch size={15} />
                </button>
              </span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>성별</span>
              <span className={styles.infoValue}>
                {customerInfo?.gender && GENDER_SHORT[customerInfo.gender] ? (
                  <StatusBadge
                    label={GENDER_SHORT[customerInfo.gender].label}
                    variant={GENDER_SHORT[customerInfo.gender].variant}
                  />
                ) : '-'}
              </span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>생년월일</span>
              <span className={styles.infoValue}>{customerInfo?.birth_date ? toShortDate(customerInfo.birth_date) : '-'}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>전화번호</span>
              <span className={styles.infoValue}>{customerInfo?.phone ?? '-'}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>{netLabel}</span>
              <span className={styles.infoValue}>{netAmount.toLocaleString()}원</span>
            </div>
          </div>

          <div className={styles.visitMemoRow}>
            <label className={styles.label}>메모</label>
            <textarea
              className={styles.visitMemoInput}
              placeholder="이 방문 전체에 대한 메모"
              rows={4}
              value={isGroup ? groupNote : (visitStates[0]?.note ?? '')}
              onChange={(e) => (isGroup ? setGroupNote(e.target.value) : updateVisit(0, { note: e.target.value }))}
            />
            <button
              type="button"
              className={styles.visitMemoSaveBtn}
              onClick={isGroup ? handleSaveGroupMemo : () => handleSaveVisitMemo(0)}
            >
              메모 저장
            </button>
          </div>

          <fieldset className={styles.lockFieldset} disabled={locked}>
            <div className={styles.field}>
              <label className={styles.label}>할인</label>
              <div className={styles.inputUnitWrap}>
                <input
                  className={styles.input}
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={formatDisplay(String(groupDiscountTotal))}
                  onChange={(e) => {
                    const digits = stripToDigits(e.target.value)
                    const capped = digits === '' ? 0 : Math.min(Number(digits), groupRawTotal)
                    setVisitStates((prev) => prev.map((v, i) => ({ ...v, discount: distributeDiscount(capped, bookings)[i] })))
                  }}
                />
                <span className={styles.inputUnit}>원</span>
              </div>
            </div>

            <div className={styles.field}>
              <label className={styles.label}>정기권 할인</label>
              <div className={styles.methodGrid}>
                <button type="button" className={styles.methodBtn} onClick={openMembershipPicker}>
                  <MdCardGiftcard size={15} />
                  회원권 차감
                </button>
                <button type="button" className={styles.methodBtn} onClick={() => setPickerTarget({ kind: 'subscription' })}>
                  <MdAutorenew size={15} />
                  구독 차감
                </button>
              </div>

              <div className={styles.lineBox}>
                {!bookings.some((_, i) => visitStates[i]?.membership || visitStates[i]?.subscriptionItem) && (
                  <span className={styles.lineEmpty}>위에서 정기권 종류를 눌러 추가하세요</span>
                )}
                {bookings.map((b, i) => {
                  const state = visitStates[i]
                  const v = perVisit[i]
                  return (
                    <span key={b.booking_id}>
                      {state?.membership && (
                        <div className={styles.lineRow}>
                          <button type="button" className={styles.lineRemoveBtn} onClick={() => removeMembershipLine(i)}>
                            <MdClose size={14} />
                          </button>
                          <MdCardGiftcard size={13} className={styles.lineMethodIcon} />
                          <span className={styles.deductLineLabel}>{b.service_name} · {state.membership.name}</span>
                          {state.membership.type === 'AMOUNT' ? (
                            <div className={styles.deductLineAmountWrap}>
                              <input
                                className={styles.lineInput}
                                type="text"
                                inputMode="numeric"
                                value={formatDisplay(state.membershipAmount)}
                                onChange={(e) => {
                                  const digits = stripToDigits(e.target.value)
                                  const capped = digits === '' ? digits : String(Math.min(Number(digits), v.membershipMax))
                                  updateVisit(i, { membershipAmount: clampAmount(capped) })
                                }}
                              />
                              <span className={styles.lineUnit}>원</span>
                            </div>
                          ) : (
                            <span className={styles.lineReadonlyAmount}>{v.appliedMembership.toLocaleString()}원</span>
                          )}
                        </div>
                      )}
                      {state?.subscriptionItem && (
                        <div className={styles.lineRow}>
                          <button type="button" className={styles.lineRemoveBtn} onClick={() => removeSubscriptionLine(i)}>
                            <MdClose size={14} />
                          </button>
                          <MdAutorenew size={13} className={styles.lineMethodIcon} />
                          <span className={styles.deductLineLabel}>{b.service_name} · {state.subscriptionItem.subscription_name}</span>
                          {state.subscriptionItem.type === 'AMOUNT' ? (
                            <div className={styles.deductLineAmountWrap}>
                              <input
                                className={styles.lineInput}
                                type="text"
                                inputMode="numeric"
                                value={formatDisplay(state.subscriptionAmount)}
                                onChange={(e) => {
                                  const digits = stripToDigits(e.target.value)
                                  const capped = digits === '' ? digits : String(Math.min(Number(digits), v.subscriptionMax))
                                  updateVisit(i, { subscriptionAmount: clampAmount(capped) })
                                }}
                              />
                              <span className={styles.lineUnit}>원</span>
                            </div>
                          ) : (
                            <span className={styles.lineReadonlyAmount}>{v.appliedSubscription.toLocaleString()}원</span>
                          )}
                        </div>
                      )}
                    </span>
                  )
                })}
              </div>
            </div>
          </fieldset>
        </div>

        <fieldset className={styles.lineList} disabled={locked}>
          <div className={styles.field}>
            <label className={styles.label}>결제 방법{isGroup ? ' (전체 합계)' : ''}</label>
            <div className={styles.methodGrid}>
              {paymentMethods.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  className={`${styles.methodBtn} ${totalLineCount >= MAX_LINES ? styles.methodBtnDisabled : ''}`}
                  onClick={() => addLine(m.value)}
                >
                  <m.icon size={18} />
                  {m.label}
                </button>
              ))}
              <button
                type="button"
                className={`${styles.methodBtn} ${(creditLineAdded || maxApplicableCredit <= 0) ? styles.methodBtnDisabled : ''}`}
                onClick={addCreditLine}
              >
                <MdAccountBalanceWallet size={15} />
                선결제 차감
              </button>
            </div>
            <span className={styles.helper}>카드/현금을 나눠 결제했으면 버튼을 여러 번 눌러 줄을 추가하세요.</span>
          </div>

          <div className={styles.lineBox}>
            {lines.length === 0 && !creditLineAdded && savedPaymentHistory.length === 0 && (
              <span className={styles.lineEmpty}>위에서 결제 방법을 눌러 추가하세요</span>
            )}
            {lines.map((line) => {
              const method = paymentMethods.find((m) => m.value === line.method)
              return (
                <div key={line.id} className={styles.lineRow}>
                  <button type="button" className={styles.lineRemoveBtn} onClick={() => removeLine(line.id)}>
                    <MdClose size={14} />
                  </button>
                  {method && <method.icon size={16} className={styles.lineMethodIcon} />}
                  <span className={styles.lineMethod}>{method?.label}</span>
                  <div className={styles.lineAmountWrap}>
                    <input
                      className={styles.lineInput}
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={formatDisplay(line.amount)}
                      onChange={(e) => updateLineAmount(line.id, e.target.value)}
                    />
                    <span className={styles.lineUnit}>원</span>
                  </div>
                </div>
              )
            })}
            {creditLineAdded && (
              <div className={styles.lineRow}>
                <button type="button" className={styles.lineRemoveBtn} onClick={removeCreditLine}>
                  <MdClose size={14} />
                </button>
                <MdAccountBalanceWallet size={13} className={styles.lineMethodIcon} />
                <span className={styles.lineMethod}>선결제 차감</span>
                <div className={styles.lineAmountWrap}>
                  <input
                    className={styles.lineInput}
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={formatDisplay(applyCredit)}
                    onChange={(e) => {
                      const digits = stripToDigits(e.target.value)
                      const capped = digits === '' ? digits : String(Math.min(Number(digits), maxApplicableCredit))
                      setApplyCredit(clampAmount(capped))
                    }}
                  />
                  <span className={styles.lineUnit}>원</span>
                </div>
              </div>
            )}
            {savedPaymentHistory.map((h) => {
              const methodInfo = paymentMethods.find((m) => m.value === h.method)
              return (
                <div key={h.payment_id} className={styles.lineRow}>
                  <button
                    type="button"
                    className={styles.lineRemoveBtn}
                    onClick={() => (isGroup ? deleteGroupHistoryRow(h.payment_id) : deleteHistoryRow(0, h.payment_id))}
                  >
                    <MdClose size={14} />
                  </button>
                  {methodInfo && <methodInfo.icon size={16} className={styles.lineMethodIcon} />}
                  <span className={styles.deductLineLabel}>{methodInfo?.label ?? h.method}</span>
                  <div className={styles.lineAmountWrap}>
                    <input
                      className={styles.lineInput}
                      type="text"
                      inputMode="numeric"
                      value={formatDisplay(
                        (isGroup ? groupHistoryEdits[h.payment_id] : visitStates[0]?.historyEdits[h.payment_id]) ?? String(h.amount)
                      )}
                      onChange={(e) =>
                        isGroup ? updateGroupHistoryEdit(h.payment_id, e.target.value) : updateHistoryEdit(0, h.payment_id, e.target.value)
                      }
                    />
                    <span className={styles.lineUnit}>원</span>
                  </div>
                </div>
              )
            })}
          </div>

          <p className={styles.paymentNote}>
            {!locked && newCreditFromExcess > 0
              ? `서비스 비용보다 ${newCreditFromExcess.toLocaleString()}원 더 받아서, 수납 확인 시 선결제 잔액으로 적립됩니다.`
              : !locked && shortfall > 0 && effectiveCovered > 0
                ? `서비스 비용보다 ${shortfall.toLocaleString()}원 부족해서, 수납 확인 시 미수금으로 남습니다.`
                : ' '}
          </p>

          <div className={styles.summaryBox}>
            {bookings.map((b) => (
              <div key={b.booking_id} className={styles.summaryRow}>
                <span className={styles.summaryLabel}>
                  {b.service_name}
                  {!isPayableBooking(b) && (
                    <span className={styles.summaryBadgeWrap}>
                      <StatusBadge
                        label={statusLabel[b.status]}
                        variant={b.status === 'noshow' ? 'danger' : 'neutral'}
                      />
                    </span>
                  )}
                </span>
                <span className={styles.summaryValue}>
                  {(isPayableBooking(b) ? (b.total_amount ?? 0) : 0).toLocaleString()}원
                </span>
              </div>
            ))}
            {(groupRawTotal - groupNetTotal) > 0 && (
              <div className={styles.summaryRow}>
                <span className={styles.summaryLabel}>할인 총액</span>
                <span className={styles.summaryValueGood}>
                  -{(groupRawTotal - groupNetTotal).toLocaleString()}원
                </span>
              </div>
            )}
            <div className={styles.summaryRowTotal}>
              <span className={styles.summaryLabel}>총합계</span>
              <span className={styles.summaryValue}>
                {(groupRawTotal - groupNetTotal) > 0 && (
                  <span className={styles.originalPrice}>{groupRawTotal.toLocaleString()}원 </span>
                )}
                {groupNetTotal.toLocaleString()}원
              </span>
            </div>
            {appliedCreditNum > 0 && (
              <div className={styles.summaryRow}>
                <span className={styles.summaryLabel}>선결제 잔액 사용</span>
                <span className={styles.summaryValueGood}>{appliedCreditNum.toLocaleString()}원</span>
              </div>
            )}
            <div className={styles.summaryRow}>
              <span className={styles.summaryLabel}>수납 금액</span>
              <span className={styles.summaryValue}>{effectiveCovered.toLocaleString()}원</span>
            </div>
          </div>
        </fieldset>
      </div>
      </>
      )}
    </Modal>

    <Modal
      isOpen={pickerTarget?.kind === 'membership'}
      onClose={() => setPickerTarget(null)}
      title="회원권 차감"
      size="sm"
    >
      {(() => {
        if (pickerTarget?.kind !== 'membership') return null
        const customerId = bookings[0].customer_id
        const deadCount = memberships.filter(isMembershipDead).length
        const visibleMemberships = showDeadMemberships ? memberships : memberships.filter((m) => !isMembershipDead(m))
        if (memberships.length === 0) {
          return <p className={styles.helper}>보유한 회원권이 없어요.</p>
        }
        return (
          <>
            {visibleMemberships.length === 0 ? (
              <p className={styles.helper}>사용 가능한 회원권이 없어요.</p>
            ) : (
              <div className={styles.membershipList}>
                {visibleMemberships.map((m) => {
                  const targetIndex = findMembershipTargetIndex(bookings, visitStates, m)
                  return (
                    <MembershipPickerRow
                      key={m.membership_id}
                      membership={m}
                      customerId={customerId}
                      bookingServiceId={targetIndex >= 0 ? bookings[targetIndex].service_id : undefined}
                      noSlot={targetIndex < 0}
                      onSelect={() => selectMembership(m, targetIndex)}
                    />
                  )
                })}
              </div>
            )}
            {deadCount > 0 && (
              <button
                type="button"
                className={styles.showDeadBtn}
                onClick={() => setShowDeadMemberships((v) => !v)}
              >
                {showDeadMemberships ? '숨기기' : `소진·만료·환불된 회원권 ${deadCount}개 더보기`}
              </button>
            )}
          </>
        )
      })()}
    </Modal>

    <Modal
      isOpen={pickerTarget?.kind === 'subscription'}
      onClose={() => setPickerTarget(null)}
      title="구독 차감"
      size="sm"
    >
      {(() => {
        if (pickerTarget?.kind !== 'subscription') return null
        const customerId = bookings[0].customer_id
        if (flatSubscriptionItems.length === 0) return <p className={styles.helper}>보유한 구독이 없어요.</p>
        return (
          <div className={styles.membershipList}>
            {flatSubscriptionItems.map((item) => {
              const targetIndex = findSubscriptionTargetIndex(bookings, visitStates, item)
              return (
                <SubscriptionPickerRow
                  key={item.item_id}
                  item={item}
                  customerId={customerId}
                  bookingServiceId={targetIndex >= 0 ? bookings[targetIndex].service_id : undefined}
                  noSlot={targetIndex < 0}
                  onSelect={() => selectSubscriptionItem(item, targetIndex)}
                />
              )
            })}
          </div>
        )
      })()}
    </Modal>

    <CustomerFormModal
      isOpen={customerDetailOpen}
      onClose={() => setCustomerDetailOpen(false)}
      customer={customerInfo ?? null}
      canManage={canManage}
      onSave={handleUpdateCustomerDetail}
    />
    </>
  )
}

interface MembershipPickerRowProps {
  membership: CustomerMembership
  customerId: string
  bookingServiceId?: string
  noSlot?: boolean
  onSelect: () => void
}

// 회원권 차감 모달의 한 줄 — 금액형이면 남은 잔액/유효기간, 횟수형이면 이 예약 시술과 맞는지
// 확인 + 남은 횟수/유효기간을 보여주고, 만료/소진/시술 불일치면 고를 수 없게 막음. 펼치면 그
// 회원권의 최근 사용 내역(몇월 며칠에 썼는지)도 확인하고 나서 고를 수 있음
function MembershipPickerRow({ membership, customerId, bookingServiceId, noSlot, onSelect }: MembershipPickerRowProps) {
  const [expanded, setExpanded] = useState(false)
  const { data: transactions } = useMembershipTransactions(customerId, expanded ? membership.membership_id : undefined)

  let usable = true
  let reason = ''
  if (membership.is_refunded) {
    usable = false
    reason = '환불된 회원권이에요'
  } else if (membership.is_expired) {
    usable = false
    reason = '만료된 회원권이에요'
  } else if (noSlot) {
    usable = false
    reason = '이미 모든 서비스에 차감이 적용됐어요'
  } else if (membership.type === 'COUNT') {
    if (!bookingServiceId || membership.service_id !== bookingServiceId) {
      usable = false
      reason = `${membership.service_name ?? '다른 시술'} 전용 회원권이라 이 예약엔 쓸 수 없어요`
    } else if (!membership.remaining_count || membership.remaining_count <= 0) {
      usable = false
      reason = '남은 횟수가 없어요'
    }
  } else if (!membership.remaining_amount || membership.remaining_amount <= 0) {
    usable = false
    reason = '남은 잔액이 없어요'
  }

  return (
    <div className={`${styles.membershipRow} ${!usable ? styles.membershipRowDisabled : ''}`}>
      <button
        type="button"
        className={styles.membershipRowMain}
        disabled={!usable}
        onClick={onSelect}
      >
        <div className={styles.membershipRowTop}>
          <span className={styles.membershipRowName}>{membership.name}</span>
          <span className={styles.membershipTypeBadge}>{membership.type === 'AMOUNT' ? '금액형' : '횟수형'}</span>
        </div>
        <div className={styles.membershipRowStat}>
          {membership.type === 'AMOUNT'
            ? `잔액 ${(membership.remaining_amount ?? 0).toLocaleString()}원`
            : `남은 횟수 ${membership.remaining_count ?? 0}회${membership.service_name ? ` (${membership.service_name})` : ''}`}
          {' · '}
          유효기간 {membership.expires_at ? formatMonthDay(membership.expires_at) : '무기한'}
        </div>
        {!usable && <div className={styles.membershipRowReason}>{reason}</div>}
      </button>

      <button
        type="button"
        className={styles.membershipExpandBtn}
        onClick={() => setExpanded((prev) => !prev)}
      >
        사용 내역 {expanded ? '숨기기' : '보기'}
      </button>

      {expanded && (
        <div className={styles.membershipHistoryList}>
          {transactions === undefined ? (
            <span className={styles.membershipHistoryEmpty}>불러오는 중...</span>
          ) : transactions.length === 0 ? (
            <span className={styles.membershipHistoryEmpty}>사용 내역이 없어요</span>
          ) : (
            transactions.map((t) => (
              <div key={t.transaction_id} className={styles.membershipHistoryItem}>
                <span>{formatMonthDay(t.created_at)}</span>
                <span className={t.amount > 0 ? styles.membershipHistoryPositive : styles.membershipHistoryNegative}>
                  {t.amount > 0 ? '+' : ''}{t.amount.toLocaleString()}{membership.type === 'AMOUNT' ? '원' : '회'}
                </span>
                {t.note && <span className={styles.membershipHistoryNote}>{t.note}</span>}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}

interface SubscriptionPickerRowProps {
  item: FlatSubscriptionItem
  customerId: string
  bookingServiceId?: string
  noSlot?: boolean
  onSelect: () => void
}

// 구독 차감 모달의 한 줄 — 회원권 횟수형과 같은 패턴: 이 예약 시술과 연결된 서비스가 맞는지,
// 만료/소진 여부를 확인해서 안 맞으면 고를 수 없게 막음. 펼치면 그 항목의 적립(구매/리필)/사용
// 내역도 확인하고 나서 고를 수 있음
function SubscriptionPickerRow({ item, customerId, bookingServiceId, noSlot, onSelect }: SubscriptionPickerRowProps) {
  const [expanded, setExpanded] = useState(false)
  const { data: transactions } = useSubscriptionTransactions(
    customerId,
    expanded ? item.subscription_id : undefined,
    expanded ? item.item_id : undefined
  )

  const remaining = item.type === 'AMOUNT' ? (item.remaining_amount ?? 0) : (item.remaining_count ?? 0)

  let usable = true
  let reason = ''
  if (item.is_refunded) {
    usable = false
    reason = '환불된 구독이에요'
  } else if (item.is_expired) {
    usable = false
    reason = '만료된 구독이에요'
  } else if (!item.service_id && noSlot) {
    usable = false
    reason = '이미 모든 서비스에 차감이 적용됐어요'
  } else if (item.service_id && item.service_id !== bookingServiceId) {
    // 금액형(서비스 없음)은 회원권 금액형처럼 아무 시술에나 쓸 수 있어서 이 검증을 건너뜀
    usable = false
    reason = `${item.service_name} 전용 구독 항목이라 이 예약엔 쓸 수 없어요`
  } else if (remaining <= 0) {
    usable = false
    reason = item.type === 'AMOUNT' ? '남은 금액이 없어요' : '남은 횟수가 없어요'
  }

  return (
    <div className={`${styles.membershipRow} ${!usable ? styles.membershipRowDisabled : ''}`}>
      <button
        type="button"
        className={styles.membershipRowMain}
        disabled={!usable}
        onClick={onSelect}
      >
        <div className={styles.membershipRowTop}>
          <span className={styles.membershipRowName}>{item.subscription_name}</span>
          <span className={styles.membershipTypeBadge}>{item.service_name}</span>
        </div>
        <div className={styles.membershipRowStat}>
          {item.type === 'AMOUNT'
            ? `남은 금액 ${remaining.toLocaleString()}원`
            : `남은 횟수 ${remaining}회`} · 다음 충전 {formatMonthDay(item.next_refill_at)}
        </div>
        {!usable && <div className={styles.membershipRowReason}>{reason}</div>}
      </button>

      <button
        type="button"
        className={styles.membershipExpandBtn}
        onClick={() => setExpanded((prev) => !prev)}
      >
        사용 내역 {expanded ? '숨기기' : '보기'}
      </button>

      {expanded && (
        <div className={styles.membershipHistoryList}>
          {transactions === undefined ? (
            <span className={styles.membershipHistoryEmpty}>불러오는 중...</span>
          ) : transactions.length === 0 ? (
            <span className={styles.membershipHistoryEmpty}>사용 내역이 없어요</span>
          ) : (
            transactions.map((t) => (
              <div key={t.transaction_id} className={styles.membershipHistoryItem}>
                <span>{formatMonthDay(t.created_at)}</span>
                <span className={t.amount > 0 ? styles.membershipHistoryPositive : styles.membershipHistoryNegative}>
                  {t.amount > 0 ? '+' : ''}{t.amount.toLocaleString()}{item.type === 'AMOUNT' ? '원' : '회'}
                </span>
                {t.note && <span className={styles.membershipHistoryNote}>{t.note}</span>}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
