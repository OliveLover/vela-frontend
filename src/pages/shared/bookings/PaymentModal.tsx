import { useEffect, useRef, useState } from 'react'
import {
  MdAccountBalance,
  MdAccountBalanceWallet,
  MdAttachMoney,
  MdAutorenew,
  MdCardGiftcard,
  MdClose,
  MdCreditCard,
} from 'react-icons/md'
import type { IconType } from 'react-icons'
import Modal from '../../../components/ui/modal/Modal.tsx'
import DeleteConfirmInput from '../../../components/ui/deleteConfirmInput/DeleteConfirmInput.tsx'
import { usePaymentHistory } from '../../../features/bookings/api/useBookings.ts'
import type {
  Booking,
  PaymentLineItem,
  PaymentLineUpdate,
  PaymentMethod,
  ProcessPaymentInput,
} from '../../../features/bookings/types.ts'
import { useCustomers } from '../../../features/customers/api/useCustomers.ts'
import { useCustomerMemberships, useMembershipTransactions } from '../../../features/memberships/api/useMemberships.ts'
import type { CustomerMembership } from '../../../features/memberships/types.ts'
import { useCustomerSubscriptions, useSubscriptionTransactions } from '../../../features/subscriptions/api/useSubscriptions.ts'
import type { CustomerSubscriptionItem } from '../../../features/subscriptions/types.ts'
import { useAuthStore } from '../../../store/authStore.ts'
import { toast } from '../../../store/toastStore.ts'
import styles from './PaymentModal.module.css'

// 구독 항목은 여러 구독(customer_subscriptions)에 걸쳐 있어서, 피커에 한 줄씩 보여주려고
// 어느 구독 소속인지(subscription_id/subscription_name/is_expired)를 같이 들고 다님
interface FlatSubscriptionItem extends CustomerSubscriptionItem {
  subscription_id: string
  subscription_name: string
  is_expired: boolean
}

function formatMonthDay(iso: string): string {
  const d = new Date(iso)
  return `${d.getMonth() + 1}월 ${d.getDate()}일`
}

// 만료됐거나(기간 지남) 다 써서(잔액/횟수 0) 앞으로 영원히 못 쓰는 회원권 — 피커 기본 목록에서 뺌
function isMembershipDead(m: CustomerMembership): boolean {
  if (m.is_expired) return true
  const remaining = m.type === 'AMOUNT' ? (m.remaining_amount ?? 0) : (m.remaining_count ?? 0)
  return remaining <= 0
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

interface PaymentModalProps {
  isOpen: boolean
  onClose: () => void
  booking: Booking
  onConfirm: (bookingId: string, data: ProcessPaymentInput) => void
  // 수납 흐름(결제줄/회원권/크레딧)은 전혀 안 건드리고 예약 메모만 저장 — 잠겨 있어도 항상 가능
  onSaveMemo: (bookingId: string, note: string) => void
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

export default function PaymentModal({
  isOpen,
  onClose,
  booking,
  onConfirm,
  onSaveMemo,
}: PaymentModalProps) {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const { data: customerList = [] } = useCustomers(userId)
  const customerInfo = customerList.find((c) => c.customer_id === booking.customer_id)
  const existingUnpaid = customerInfo?.unpaid_amount ?? 0
  const existingCredit = customerInfo?.credit_amount ?? 0

  const { data: memberships = [] } = useCustomerMemberships(isOpen ? booking.customer_id : undefined)
  const { data: subscriptions = [] } = useCustomerSubscriptions(isOpen ? booking.customer_id : undefined)
  const flatSubscriptionItems: FlatSubscriptionItem[] = subscriptions.flatMap((s) =>
    s.items.map((i) => ({ ...i, subscription_id: s.subscription_id, subscription_name: s.name, is_expired: s.is_expired }))
  )

  const { data: historyData } = usePaymentHistory(isOpen ? booking.booking_id : undefined)
  const savedHistory = historyData ?? []
  const historyLoaded = historyData !== undefined
  // 저장된 내역의 수정/삭제는 '수납 확인'을 눌러야 서버에 반영되도록 로컬에만 들고 있음
  const [historyEdits, setHistoryEdits] = useState<Record<string, string>>({})
  const [deletedIds, setDeletedIds] = useState<string[]>([])
  const history = savedHistory
    .filter((h) => !deletedIds.includes(h.payment_id))
    .map((h) => ({ ...h, amount: h.payment_id in historyEdits ? Number(historyEdits[h.payment_id]) || 0 : h.amount }))

  const originalCost = booking.total_amount ?? 0
  const [discount, setDiscount] = useState(String(booking.discount_amount ?? 0))
  const [lines, setLines] = useState<PaymentLine[]>([])
  const [memo, setMemo] = useState(booking.note ?? '')
  const [unlocked, setUnlocked] = useState(false)
  const [applyCredit, setApplyCredit] = useState('0')
  const [creditLineAdded, setCreditLineAdded] = useState(false)
  const [appliedMembership, setAppliedMembership] = useState<CustomerMembership | null>(null)
  const [membershipAmount, setMembershipAmount] = useState('0')
  const [membershipPickerOpen, setMembershipPickerOpen] = useState(false)
  // 소진/만료된 회원권은 다시는 못 쓰는 상태라 매번 결제 모달 열 때마다 계속 쌓여 보이면 지저분함 —
  // 기본으론 숨기고 눌러야만 펼쳐서 보여줌(서비스 불일치처럼 이 예약에만 못 쓰는 건 계속 보여줌)
  const [showDeadMemberships, setShowDeadMemberships] = useState(false)
  const [appliedSubscriptionItem, setAppliedSubscriptionItem] = useState<FlatSubscriptionItem | null>(null)
  const [subscriptionAmount, setSubscriptionAmount] = useState('0')
  const [subscriptionPickerOpen, setSubscriptionPickerOpen] = useState(false)
  const [confirmDeletePayment, setConfirmDeletePayment] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')

  // 이 예약이 이미 회원권을 쓰고 있었으면(booking.membership_id) 결제 모달을 다시 열었을 때도
  // 카드/현금 내역처럼 한 줄로 보여주고 삭제(제거→확인 시 서버가 자동으로 리버스)할 수 있게
  // 초기 1회만 로컬 상태로 끌어옴 — memberships 목록이 비동기로 도착해서 effect로 처리
  const membershipInitialized = useRef(false)
  useEffect(() => {
    if (membershipInitialized.current) return
    if (!booking.membership_id) {
      membershipInitialized.current = true
      return
    }
    if (memberships.length === 0) return
    const existing = memberships.find((m) => m.membership_id === booking.membership_id)
    if (existing) {
      setAppliedMembership(existing)
      setMembershipAmount(String(booking.membership_amount ?? 0))
    }
    membershipInitialized.current = true
  }, [memberships, booking.membership_id, booking.membership_amount])

  // 회원권과 같은 이유 — 이 예약이 이미 구독 항목을 쓰고 있었으면(booking.subscription_item_id)
  // 재조회 시 한 줄로 복원해서 보여줌
  const subscriptionInitialized = useRef(false)
  useEffect(() => {
    if (subscriptionInitialized.current) return
    if (!booking.subscription_item_id) {
      subscriptionInitialized.current = true
      return
    }
    if (subscriptions.length === 0) return
    for (const s of subscriptions) {
      const existing = s.items.find((i) => i.item_id === booking.subscription_item_id)
      if (existing) {
        setAppliedSubscriptionItem({ ...existing, subscription_id: s.subscription_id, subscription_name: s.name, is_expired: s.is_expired })
        setSubscriptionAmount(String(booking.subscription_amount ?? 0))
        break
      }
    }
    subscriptionInitialized.current = true
  }, [subscriptions, booking.subscription_item_id, booking.subscription_amount])

  // 회원권과 같은 이유로 — 이 예약이 이미 선결제 크레딧을 쓰고 있었으면(booking.credit_delta > 0)
  // 재조회 시 한 줄로 복원해서 보여줌. 음수(초과결제로 적립)면 복원할 "쓴 줄"이 없음
  const creditInitialized = useRef(false)
  useEffect(() => {
    if (creditInitialized.current) return
    if ((booking.credit_delta ?? 0) > 0) {
      setCreditLineAdded(true)
      setApplyCredit(String(booking.credit_delta))
    }
    creditInitialized.current = true
  }, [booking.credit_delta])

  // 수납 확인을 한 번이라도 거친 예약(완납이든 미수금이든)은 실수로 바뀌지 않게 잠그고,
  // '수정 잠금 해제'를 눌러야 고칠 수 있음 — 완납만 잠그면 미수금 예약은 바로 열려서 UI가 일관되지 않았음
  const isComplete = booking.status === 'paid' || booking.status === 'unpaid'
  const locked = isComplete && !unlocked
  // 이 예약이 쓴 회원권/구독이 그 사이 만료됐으면 "수정 잠금 해제" 자체를 막음 — 서버는 이미
  // 적용돼 있던 걸 그대로 유지하는 재수정은 안전하게 허용하지만(reverse+reapply가 제자리로
  // 돌아옴), 운영 방침상 만료된 회원권/구독이 걸린 결제는 더 이상 손대지 않기로 함. 메모는
  // 이 흐름과 무관하게 항상 따로 수정 가능(메모 저장 버튼)
  const appliedMembershipExpired = !!booking.membership_id
    && !!memberships.find((m) => m.membership_id === booking.membership_id)?.is_expired
  const appliedSubscriptionExpired = !!booking.subscription_item_id
    && !!flatSubscriptionItems.find((i) => i.item_id === booking.subscription_item_id)?.is_expired
  const unlockBlockedByExpiry = appliedMembershipExpired || appliedSubscriptionExpired
  // 저장된 결제 줄이 있으면 당연히 되돌릴 수 있고, 줄이 하나도 없어도 수납 확인을 거친 예약은
  // (0원 미수금 확인, 선결제 크레딧/회원권만으로 전액 커버돼서 paid_amount가 0인 완납 등 —
  // booking_payments엔 아무것도 없는 경우) 이걸로만 예약 상태로 되돌릴 수 있음
  const canResetPayment = savedHistory.length > 0 || isComplete

  const discountNum = Number(discount) || 0
  const serviceCostNum = Math.max(originalCost - discountNum, 0)
  // 이미 저장된 수납 내역 합계(서버 최신값). 내역을 못 불러왔을 땐 예약에 담긴 값을 사용
  const existingPaid = historyLoaded ? history.reduce((sum, h) => sum + h.amount, 0) : (booking.paid_amount ?? 0)
  const totalLineCount = history.length + lines.length
  const linesTotal = lines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0)

  // 이 예약분에 실제로(카드/현금/계좌이체로) 들어온 돈 전부(기존 내역 수정분 + 새로 추가한 줄).
  // 선결제 잔액/회원권 사용분은 별도(아래 appliedCreditNum/appliedMembershipNum)
  const totalPaidForBooking = existingPaid + linesTotal
  const remainingBeforeMembership = Math.max(serviceCostNum - totalPaidForBooking, 0)

  // 회원권 차감 미리보기 — 서버(BookingService.applyMembershipUsage)와 같은 clamp 규칙.
  // 금액형은 남은 청구액/잔액 중 작은 값까지 조절 가능, 횟수형은 고정으로 남은 청구액 전부를 커버.
  // appliedMembership.remaining_amount는 이 예약이 전에 썼던 분만큼 이미 차감된 값이라(서버가
  // 재수정 시 리버스 후 재적용하므로), 이 예약이 그 회원권을 전에 썼던 몫을 다시 더해줘야
  // "지금 되돌리면 실제로 쓸 수 있는 금액"이 정확해짐 — 안 더하면 수정할 때마다 상한이 깎여 보임
  const ownPreviousMembershipAmount =
    appliedMembership && booking.membership_id === appliedMembership.membership_id
      ? booking.membership_amount ?? 0
      : 0
  const membershipMaxApplicable = !appliedMembership
    ? 0
    : appliedMembership.type === 'AMOUNT'
      ? Math.min((appliedMembership.remaining_amount ?? 0) + ownPreviousMembershipAmount, remainingBeforeMembership)
      : remainingBeforeMembership
  const appliedMembershipNum = !appliedMembership
    ? 0
    : appliedMembership.type === 'AMOUNT'
      ? Math.min(Number(membershipAmount) || 0, membershipMaxApplicable)
      : membershipMaxApplicable

  // 구독 차감 미리보기 — 회원권과 같은 규칙. 횟수형은 고정으로 남은 청구액 전부를 커버,
  // 금액형은 남은 청구액/잔액 중 작은 값까지 조절 가능(이유도 회원권 금액형과 동일 —
  // 재수정 시 이 예약이 전에 썼던 몫을 다시 더해줘야 상한이 안 깎여 보임)
  const remainingBeforeSubscription = Math.max(remainingBeforeMembership - appliedMembershipNum, 0)
  const ownPreviousSubscriptionAmount =
    appliedSubscriptionItem && booking.subscription_item_id === appliedSubscriptionItem.item_id
      ? booking.subscription_amount ?? 0
      : 0
  const subscriptionMaxApplicable = !appliedSubscriptionItem
    ? 0
    : appliedSubscriptionItem.type === 'AMOUNT'
      ? Math.min((appliedSubscriptionItem.remaining_amount ?? 0) + ownPreviousSubscriptionAmount, remainingBeforeSubscription)
      : remainingBeforeSubscription
  const appliedSubscriptionNum = !appliedSubscriptionItem
    ? 0
    : appliedSubscriptionItem.type === 'AMOUNT'
      ? Math.min(Number(subscriptionAmount) || 0, subscriptionMaxApplicable)
      : subscriptionMaxApplicable

  const remainingBeforeCredit = Math.max(remainingBeforeSubscription - appliedSubscriptionNum, 0)
  // existingCredit도 같은 이유로 이 예약이 전에 썼던 크레딧만큼 이미 차감된 값이라 되돌려 더해줌
  const ownPreviousCreditDelta = Math.max(booking.credit_delta ?? 0, 0)
  const maxApplicableCredit = Math.min(existingCredit + ownPreviousCreditDelta, remainingBeforeCredit)
  const appliedCreditNum = Math.min(Number(applyCredit) || 0, maxApplicableCredit)
  const effectiveCovered = totalPaidForBooking + appliedCreditNum + appliedMembershipNum + appliedSubscriptionNum
  // 실결제가 서비스 비용을 넘는 초과분은 수납 확인 시 고객 선결제 잔액으로 적립됨(서버와 동일 규칙)
  const newCreditFromExcess = Math.max(totalPaidForBooking - serviceCostNum, 0)

  // 이 예약 하나의 미수금 기여분(서버가 예약별로 클램프해서 더하는 값과 동일한 방식) — 결제
  // 확인 전 예약은 애초에 고객 전체 미수금 집계에 안 들어가 있었으므로 기존 기여분은 0
  const oldContribution = isComplete ? (booking.unpaid_amount ?? 0) : 0
  const newContribution = Math.max(serviceCostNum - effectiveCovered, 0)
  const unpaidAfter = Math.max(existingUnpaid - oldContribution + newContribution, 0)
  // 지금 보이는 전체 미수금(existingUnpaid)에서 이번 결제 확정 시 바뀔 양 — +면 늘어남, -면 줄어듦
  const unpaidDelta = unpaidAfter - existingUnpaid
  const unpaidReduction = Math.max(-unpaidDelta, 0)

  // 미수금과 선결제 잔액을 따로 보여주면 "둘이 합치면 상쇄되는 거 아니야?"라는 혼란을 주므로,
  // 고객 상세와 같은 방식으로 순액 하나로만 보여줌(실제 상계는 여전히 '선결제 잔액 사용'
  // 입력으로 직원이 명시적으로 해야 함 — 이건 표시만 합친 것). "지금 확인하면 이렇게 바뀜"
  // 미리보기(→ 이후값)는 줄만 추가하고 금액을 안 채워도 떠버리는 문제가 있어서 제거함
  const net = existingCredit - existingUnpaid
  const netLabel = net > 0 ? '선결제 잔액' : '미수금'
  const netAmount = Math.abs(net)

  const addLine = (method: PaymentMethod) => {
    if (totalLineCount >= MAX_LINES) {
      toast.warning(`결제 수단은 최대 ${MAX_LINES}개까지만 나눠 추가할 수 있어요`)
      return
    }
    const remainingBeforeThisLine = Math.max(serviceCostNum - existingPaid - linesTotal, 0)
    setLines((prev) => [
      ...prev,
      { id: crypto.randomUUID(), method, amount: remainingBeforeThisLine > 0 ? String(remainingBeforeThisLine) : '' },
    ])
  }

  const removeLine = (id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id))
  }

  // '선결제 차감'도 다른 결제 방법처럼 버튼을 누르면 목록에 줄로 추가됨(실제로는 booking_payments가
  // 아니라 apply_credit_amount로 따로 보내짐 — UI만 통일, 전송 방식은 여전히 분리돼 있음)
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

  // 회원권 차감 모달에서 고르면 바로 줄로 추가(실제로는 use_membership_id로 따로 보내짐 —
  // 선결제 차감과 같은 패턴). 금액형은 그 시점 최대 적용 가능액으로 기본 채움, 횟수형은 고정이라 안 씀
  const selectMembership = (membership: CustomerMembership) => {
    setAppliedMembership(membership)
    if (membership.type === 'AMOUNT') {
      const max = Math.min(membership.remaining_amount ?? 0, remainingBeforeMembership)
      setMembershipAmount(String(max))
    }
    setMembershipPickerOpen(false)
  }

  const removeMembershipLine = () => {
    setAppliedMembership(null)
    setMembershipAmount('0')
  }

  const openMembershipPicker = () => {
    if (appliedMembership) {
      toast.warning('이미 적용된 회원권이 있어요. 줄의 X를 눌러 제거한 뒤 다시 선택해주세요')
      return
    }
    setShowDeadMemberships(false)
    setMembershipPickerOpen(true)
  }

  // 구독 차감 모달에서 고르면 바로 줄로 추가(실제로는 use_subscription_item_id로 따로 보내짐) —
  // 회원권과 같은 패턴: 금액형은 그 시점 최대 적용 가능액으로 기본 채움, 횟수형은 고정이라 안 씀
  const selectSubscriptionItem = (item: FlatSubscriptionItem) => {
    setAppliedSubscriptionItem(item)
    if (item.type === 'AMOUNT') {
      const max = Math.min(item.remaining_amount ?? 0, remainingBeforeSubscription)
      setSubscriptionAmount(String(max))
    }
    setSubscriptionPickerOpen(false)
  }

  const removeSubscriptionLine = () => {
    setAppliedSubscriptionItem(null)
    setSubscriptionAmount('0')
  }

  const openSubscriptionPicker = () => {
    if (appliedSubscriptionItem) {
      toast.warning('이미 적용된 구독이 있어요. 줄의 X를 눌러 제거한 뒤 다시 선택해주세요')
      return
    }
    setSubscriptionPickerOpen(true)
  }

  const updateLineAmount = (id: string, amount: string) => {
    setLines((prev) =>
      prev.map((l) => (l.id === id ? { ...l, amount: clampAmount(stripToDigits(amount)) } : l))
    )
  }

  const handleConfirm = () => {
    const payments: PaymentLineItem[] = lines
      .filter((l) => (Number(l.amount) || 0) > 0)
      .map((l) => ({ method: l.method, amount: Number(l.amount) }))
    const updated_payments: PaymentLineUpdate[] = savedHistory
      .filter((h) => !deletedIds.includes(h.payment_id) && h.payment_id in historyEdits)
      .map((h) => ({ payment_id: h.payment_id, method: h.method, amount: Number(historyEdits[h.payment_id]) || 0 }))
      .filter((u) => u.amount > 0 && u.amount !== savedHistory.find((h) => h.payment_id === u.payment_id)?.amount)
    onConfirm(booking.booking_id, {
      total_amount: originalCost,
      discount_amount: discountNum,
      payments,
      updated_payments,
      deleted_payment_ids: deletedIds,
      // 메모는 "메모 저장" 버튼으로만 저장 — 여기선 수납 내용만 다루도록 예약에 이미 저장된
      // 값을 그대로 다시 보냄(메모칸에 입력만 하고 저장은 안 누른 변경사항은 반영 안 됨)
      note: booking.note,
      reset_confirmation: false,
      apply_credit_amount: appliedCreditNum,
      use_membership_id: appliedMembership ? appliedMembership.membership_id : undefined,
      use_subscription_item_id: appliedSubscriptionItem ? appliedSubscriptionItem.item_id : undefined,
    })
  }

  // 수납 전체 삭제: 이 예약의 수납 내역/할인/메모를 모두 지우고 예약 상태로 되돌림
  const handleDeleteAllPayments = () => {
    onConfirm(booking.booking_id, {
      total_amount: originalCost,
      discount_amount: 0,
      payments: [],
      updated_payments: [],
      deleted_payment_ids: savedHistory.map((h) => h.payment_id),
      note: '',
      reset_confirmation: true,
      apply_credit_amount: 0,
    })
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
            <strong>{booking.customer_name}</strong>님의 수납 내역을 삭제하시겠습니까?
            <br />
            {savedHistory.length > 0
              ? `저장된 수납 ${savedHistory.length}건과 할인, 수납 메모가 모두 지워지고 예약 상태로 돌아갑니다.`
              : '수납 확인 처리와 할인, 수납 메모가 모두 지워지고 예약 상태로 돌아갑니다.'}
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
          <fieldset className={styles.lockFieldset} disabled={locked}>
          <div className={styles.bookingInfo}>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>고객</span>
              <span className={styles.infoValue}>{booking.customer_name}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>서비스</span>
              <span className={styles.infoValue}>{booking.service_name}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>담당자</span>
              <span className={styles.infoValue}>{booking.staff_name}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>{netLabel}</span>
              <span className={styles.infoValue}>{netAmount.toLocaleString()}원</span>
            </div>
          </div>

          <p className={styles.paymentNote}>
            {!locked && newCreditFromExcess > 0
              ? `서비스 비용보다 ${newCreditFromExcess.toLocaleString()}원 더 받아서, 수납 확인 시 선결제 잔액으로 적립됩니다.`
              : !locked && effectiveCovered > 0 && newContribution > 0
                ? `서비스 비용보다 ${newContribution.toLocaleString()}원 부족해서, 수납 확인 시 미수금으로 남습니다.`
                : ' '}
          </p>

          <div className={styles.field}>
            <label className={styles.label}>할인</label>
            <div className={styles.inputUnitWrap}>
              <input
                className={styles.input}
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={formatDisplay(discount)}
                onChange={(e) => {
                  const digits = stripToDigits(e.target.value)
                  const capped = digits === '' ? digits : String(Math.min(Number(digits), originalCost))
                  setDiscount(clampAmount(capped))
                }}
              />
              <span className={styles.inputUnit}>원</span>
            </div>
          </div>
          </fieldset>

          <div className={`${styles.field} ${styles.memoField}`}>
            <label className={styles.label}>메모</label>
            <textarea
              className={`${styles.textarea} ${styles.memoTextarea}`}
              placeholder="예약 관련 메모 (선택)"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
            />
            <button
              type="button"
              className={styles.memoSaveBtn}
              onClick={() => onSaveMemo(booking.booking_id, memo)}
            >
              메모 저장
            </button>
          </div>
        </div>

        <fieldset className={styles.lineList} disabled={locked}>
          <div className={styles.field}>
            <label className={styles.label}>결제 방법</label>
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
              <button
                type="button"
                className={`${styles.methodBtn} ${appliedMembership ? styles.methodBtnDisabled : ''}`}
                onClick={openMembershipPicker}
              >
                <MdCardGiftcard size={15} />
                회원권 차감
              </button>
              <button
                type="button"
                className={`${styles.methodBtn} ${appliedSubscriptionItem ? styles.methodBtnDisabled : ''}`}
                onClick={openSubscriptionPicker}
              >
                <MdAutorenew size={15} />
                구독 차감
              </button>
            </div>
            <span className={styles.helper}>카드/현금을 나눠 결제했으면 버튼을 여러 번 눌러 줄을 추가하세요.</span>
          </div>

          <div className={styles.lineBox}>
            {history.length === 0 && lines.length === 0 && !creditLineAdded && !appliedMembership && !appliedSubscriptionItem && (
              <span className={styles.lineEmpty}>위에서 결제 방법을 눌러 추가하세요</span>
            )}
              {history.map((item) => (
                <PaymentHistoryRow
                  key={item.payment_id}
                  methodLabel={paymentMethods.find((m) => m.value === item.method)?.label ?? item.method}
                  icon={paymentMethods.find((m) => m.value === item.method)?.icon}
                  value={historyEdits[item.payment_id] ?? String(item.amount)}
                  onChange={(v) => setHistoryEdits((prev) => ({ ...prev, [item.payment_id]: clampAmount(stripToDigits(v)) }))}
                  onBlur={() => {
                    if ((Number(historyEdits[item.payment_id]) || 0) > 0) return
                    setHistoryEdits((prev) => {
                      const next = { ...prev }
                      delete next[item.payment_id]
                      return next
                    })
                  }}
                  onDelete={() => setDeletedIds((prev) => [...prev, item.payment_id])}
                />
              ))}
            {lines.map((line) => {
                const method = paymentMethods.find((m) => m.value === line.method)
                return (
                <div key={line.id} className={styles.lineRow}>
                  <button
                    type="button"
                    className={styles.lineRemoveBtn}
                    onClick={() => removeLine(line.id)}
                  >
                    <MdClose size={14} />
                  </button>
                  {method && <method.icon size={16} className={styles.lineMethodIcon} />}
                  <span className={styles.lineMethod}>
                    {method?.label}
                  </span>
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
                <button
                  type="button"
                  className={styles.lineRemoveBtn}
                  onClick={removeCreditLine}
                >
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
            {appliedMembership && (
              <div className={styles.lineRow}>
                <button
                  type="button"
                  className={styles.lineRemoveBtn}
                  onClick={removeMembershipLine}
                >
                  <MdClose size={14} />
                </button>
                <MdCardGiftcard size={13} className={styles.lineMethodIcon} />
                <span className={styles.lineMethod}>{appliedMembership.name}</span>
                {appliedMembership.type === 'AMOUNT' ? (
                  <div className={styles.lineAmountWrap}>
                    <input
                      className={styles.lineInput}
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={formatDisplay(membershipAmount)}
                      onChange={(e) => {
                        const digits = stripToDigits(e.target.value)
                        const capped = digits === '' ? digits : String(Math.min(Number(digits), membershipMaxApplicable))
                        setMembershipAmount(clampAmount(capped))
                      }}
                    />
                    <span className={styles.lineUnit}>원</span>
                  </div>
                ) : (
                  <div className={styles.lineAmountWrap}>
                    <span className={styles.lineReadonlyAmount}>1회 · {appliedMembershipNum.toLocaleString()}원</span>
                  </div>
                )}
              </div>
            )}
            {appliedSubscriptionItem && (
              <div className={styles.lineRow}>
                <button
                  type="button"
                  className={styles.lineRemoveBtn}
                  onClick={removeSubscriptionLine}
                >
                  <MdClose size={14} />
                </button>
                <MdAutorenew size={13} className={styles.lineMethodIcon} />
                <span className={styles.lineMethod}>{appliedSubscriptionItem.subscription_name}</span>
                {appliedSubscriptionItem.type === 'AMOUNT' ? (
                  <div className={styles.lineAmountWrap}>
                    <input
                      className={styles.lineInput}
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={formatDisplay(subscriptionAmount)}
                      onChange={(e) => {
                        const digits = stripToDigits(e.target.value)
                        const capped = digits === '' ? digits : String(Math.min(Number(digits), subscriptionMaxApplicable))
                        setSubscriptionAmount(clampAmount(capped))
                      }}
                    />
                    <span className={styles.lineUnit}>원</span>
                  </div>
                ) : (
                  <div className={styles.lineAmountWrap}>
                    <span className={styles.lineReadonlyAmount}>1회 · {appliedSubscriptionNum.toLocaleString()}원</span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className={styles.summaryBox}>
            {discountNum > 0 && (
              <div className={styles.summaryRow}>
                <span className={`${styles.summaryLabel} ${styles.originalPrice}`}>서비스 비용</span>
                <span className={styles.originalPrice}>{originalCost.toLocaleString()}원</span>
              </div>
            )}
            <div className={styles.summaryRow}>
              <span className={styles.summaryLabel}>{discountNum > 0 ? '할인적용' : '서비스 비용'}</span>
              <span className={discountNum > 0 ? styles.summaryValueGood : styles.summaryValue}>
                {serviceCostNum.toLocaleString()}원
              </span>
            </div>
            {!locked && appliedMembershipNum > 0 && (
              <div className={styles.summaryRow}>
                <span className={styles.summaryLabel}>회원권 차감</span>
                <span className={styles.summaryValueGood}>{appliedMembershipNum.toLocaleString()}원</span>
              </div>
            )}
            {!locked && appliedSubscriptionNum > 0 && (
              <div className={styles.summaryRow}>
                <span className={styles.summaryLabel}>구독 차감</span>
                <span className={styles.summaryValueGood}>{appliedSubscriptionNum.toLocaleString()}원</span>
              </div>
            )}
            {!locked && appliedCreditNum > 0 && (
              <div className={styles.summaryRow}>
                <span className={styles.summaryLabel}>선결제 잔액 사용</span>
                <span className={styles.summaryValueGood}>{appliedCreditNum.toLocaleString()}원</span>
              </div>
            )}
            {!locked && unpaidReduction > 0 && (
              <div className={styles.summaryRow}>
                <span className={styles.summaryLabel}>미수금 차감</span>
                <span className={styles.summaryValue}>{unpaidReduction.toLocaleString()}원</span>
              </div>
            )}
            {(totalLineCount > 0 || appliedCreditNum > 0 || appliedMembershipNum > 0 || appliedSubscriptionNum > 0) && (
              <div className={styles.summaryRowTotal}>
                <span className={styles.summaryLabel}>수납 금액</span>
                <span className={styles.summaryValue}>{effectiveCovered.toLocaleString()}원</span>
              </div>
            )}
          </div>
        </fieldset>
      </div>
      </>
      )}
    </Modal>

    <Modal
      isOpen={membershipPickerOpen}
      onClose={() => setMembershipPickerOpen(false)}
      title="회원권 차감"
      size="sm"
    >
      {(() => {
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
                {visibleMemberships.map((m) => (
                  <MembershipPickerRow
                    key={m.membership_id}
                    membership={m}
                    customerId={booking.customer_id}
                    bookingServiceId={booking.service_id}
                    onSelect={() => selectMembership(m)}
                  />
                ))}
              </div>
            )}
            {deadCount > 0 && (
              <button
                type="button"
                className={styles.showDeadBtn}
                onClick={() => setShowDeadMemberships((v) => !v)}
              >
                {showDeadMemberships ? '숨기기' : `소진·만료된 회원권 ${deadCount}개 더보기`}
              </button>
            )}
          </>
        )
      })()}
    </Modal>

    <Modal
      isOpen={subscriptionPickerOpen}
      onClose={() => setSubscriptionPickerOpen(false)}
      title="구독 차감"
      size="sm"
    >
      {flatSubscriptionItems.length === 0 ? (
        <p className={styles.helper}>보유한 구독이 없어요.</p>
      ) : (
        <div className={styles.membershipList}>
          {flatSubscriptionItems.map((item) => (
            <SubscriptionPickerRow
              key={item.item_id}
              item={item}
              customerId={booking.customer_id}
              bookingServiceId={booking.service_id}
              onSelect={() => selectSubscriptionItem(item)}
            />
          ))}
        </div>
      )}
    </Modal>
    </>
  )
}

interface PaymentHistoryRowProps {
  methodLabel: string
  icon?: IconType
  value: string
  onChange: (value: string) => void
  onBlur: () => void
  onDelete: () => void
}

// 이미 저장된 수납 내역 한 줄 — 수정/삭제는 부모 상태에만 반영되고 '수납 확인' 때 한꺼번에 저장됨
function PaymentHistoryRow({ methodLabel, icon: Icon, value, onChange, onBlur, onDelete }: PaymentHistoryRowProps) {
  return (
    <div className={styles.lineRow}>
      <button type="button" className={styles.lineRemoveBtn} onClick={onDelete}>
        <MdClose size={14} />
      </button>
      {Icon && <Icon size={16} className={styles.lineMethodIcon} />}
      <span className={styles.lineMethod}>{methodLabel}</span>
      <div className={styles.lineAmountWrap}>
        <input
          className={styles.lineInput}
          type="text"
          inputMode="numeric"
          value={formatDisplay(value)}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
        />
        <span className={styles.lineUnit}>원</span>
      </div>
    </div>
  )
}

interface MembershipPickerRowProps {
  membership: CustomerMembership
  customerId: string
  bookingServiceId?: string
  onSelect: () => void
}

// 회원권 차감 모달의 한 줄 — 금액형이면 남은 잔액/유효기간, 횟수형이면 이 예약 시술과 맞는지
// 확인 + 남은 횟수/유효기간을 보여주고, 만료/소진/시술 불일치면 고를 수 없게 막음. 펼치면 그
// 회원권의 최근 사용 내역(몇월 며칠에 썼는지)도 확인하고 나서 고를 수 있음
function MembershipPickerRow({ membership, customerId, bookingServiceId, onSelect }: MembershipPickerRowProps) {
  const [expanded, setExpanded] = useState(false)
  const { data: transactions } = useMembershipTransactions(customerId, expanded ? membership.membership_id : undefined)

  let usable = true
  let reason = ''
  if (membership.is_expired) {
    usable = false
    reason = '만료된 회원권이에요'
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
  onSelect: () => void
}

// 구독 차감 모달의 한 줄 — 회원권 횟수형과 같은 패턴: 이 예약 시술과 연결된 서비스가 맞는지,
// 만료/소진 여부를 확인해서 안 맞으면 고를 수 없게 막음. 펼치면 그 항목의 적립(구매/리필)/사용
// 내역도 확인하고 나서 고를 수 있음
function SubscriptionPickerRow({ item, customerId, bookingServiceId, onSelect }: SubscriptionPickerRowProps) {
  const [expanded, setExpanded] = useState(false)
  const { data: transactions } = useSubscriptionTransactions(
    customerId,
    expanded ? item.subscription_id : undefined,
    expanded ? item.item_id : undefined
  )

  const remaining = item.type === 'AMOUNT' ? (item.remaining_amount ?? 0) : (item.remaining_count ?? 0)

  let usable = true
  let reason = ''
  if (item.is_expired) {
    usable = false
    reason = '만료된 구독이에요'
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
