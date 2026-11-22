import { useEffect, useMemo, useRef, useState } from 'react'
import {
  MdAccountBalance,
  MdAttachMoney,
  MdAutorenew,
  MdCardGiftcard,
  MdCheckBox,
  MdCheckBoxOutlineBlank,
  MdClose,
  MdCreditCard,
  MdPayments,
  MdReceiptLong,
} from 'react-icons/md'
import type { IconType } from 'react-icons'
import AdminPageHeader from '../../../components/admin/AdminPageHeader.tsx'
import Modal from '../../../components/ui/modal/Modal.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import { useCustomerBookings, useProcessPayment } from '../../../features/bookings/api/useBookings.ts'
import type { Booking, PaymentLineItem, PaymentMethod } from '../../../features/bookings/types.ts'
import { useAddCredit, useCustomers } from '../../../features/customers/api/useCustomers.ts'
import type { Customer } from '../../../features/customers/types.ts'
import { useMembershipPlans, usePurchaseMembership } from '../../../features/memberships/api/useMemberships.ts'
import type { MembershipPlan } from '../../../features/memberships/types.ts'
import { useSubscriptionPlans, usePurchaseSubscription } from '../../../features/subscriptions/api/useSubscriptions.ts'
import type { SubscriptionPlan } from '../../../features/subscriptions/types.ts'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import { toast } from '../../../store/toastStore.ts'
import { formatPhoneNumber, formatPrice } from '../../../utils/format.ts'
import styles from './CheckoutPage.module.css'

type Action = 'membership' | 'subscription' | 'unpaid' | 'credit'

const MAX_LINES = 5

const paymentMethods: { value: PaymentMethod; label: string; icon: IconType }[] = [
  { value: 'card', label: '카드', icon: MdCreditCard },
  { value: 'cash', label: '현금', icon: MdAttachMoney },
  { value: 'transfer', label: '계좌이체', icon: MdAccountBalance },
]

interface PoolLine {
  id: string
  method: PaymentMethod
  amount: string
}

interface MembershipCartItem {
  planId: string
  name: string
  price: number
}

interface SubscriptionCartItem {
  planId: string
  name: string
  price: number
}

const genderLabel: Record<string, string> = {
  MALE: '남성',
  FEMALE: '여성',
}

function formatBirthDate(date?: string) {
  if (!date) return '-'
  return new Date(date).toLocaleDateString('ko-KR')
}

function stripToDigits(value: string): string {
  return value.replace(/[^\d]/g, '')
}
function formatDisplay(raw: string): string {
  if (raw === '') return ''
  return Number(raw).toLocaleString()
}

// 공통 결제수단 풀(lines, 합계 = 장바구니 총액)을 순서대로 각 구매 건(targets)에 나눠 배분.
// 한 결제 줄이 여러 건에 걸쳐 쪼개질 수 있음 — 예: 카드 10만원 줄이 회원권 6만원 + 미수금 4만원으로 분할
function allocatePayments(lines: PoolLine[], targets: number[]): PaymentLineItem[][] {
  const pool = lines
    .map((l) => ({ method: l.method, remaining: Number(l.amount) || 0 }))
    .filter((l) => l.remaining > 0)
  let poolIdx = 0
  return targets.map((target) => {
    let need = target
    const parts: PaymentLineItem[] = []
    while (need > 0 && poolIdx < pool.length) {
      const cur = pool[poolIdx]
      const take = Math.min(cur.remaining, need)
      if (take > 0) {
        parts.push({ method: cur.method, amount: take })
        cur.remaining -= take
        need -= take
      }
      if (cur.remaining === 0) poolIdx++
    }
    return parts
  })
}

export default function CheckoutPage() {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const shopId = (user ? getActiveShop(user)?.shop_id : undefined) ?? ''

  const { data: customerList = [] } = useCustomers(userId)
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | undefined>()
  const selectedCustomer = customerList.find((c) => c.customer_id === selectedCustomerId)

  const [membershipItems, setMembershipItems] = useState<MembershipCartItem[]>([])
  const [subscriptionItems, setSubscriptionItems] = useState<SubscriptionCartItem[]>([])
  const [bookingAmounts, setBookingAmounts] = useState<Record<string, string>>({})
  const [creditAmount, setCreditAmount] = useState('')
  const [lines, setLines] = useState<PoolLine[]>([])
  const [openModal, setOpenModal] = useState<Action | null>(null)

  const resetCart = () => {
    setMembershipItems([])
    setSubscriptionItems([])
    setBookingAmounts({})
    setCreditAmount('')
    setLines([])
    setOpenModal(null)
  }

  const handleSelectCustomer = (c: Customer) => {
    setSelectedCustomerId(c.customer_id)
    resetCart()
  }

  // 체크박스는 클릭으로 바로 선택되니, 모달에서 Enter는 '완료'를 누른 것과 동일하게 확정 후 닫음
  useEffect(() => {
    if (!openModal) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        setOpenModal(null)
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [openModal])

  const { data: plans = [] } = useMembershipPlans(userId)
  const activePlans = plans.filter((p) => p.is_active)

  const { data: subscriptionPlans = [] } = useSubscriptionPlans(userId)
  const activeSubscriptionPlans = subscriptionPlans.filter((p) => p.is_active)

  const { data: bookings = [], isLoading: bookingsLoading } = useCustomerBookings(selectedCustomer?.customer_id)
  const unpaidBookings = bookings.filter((b) => b.status === 'unpaid')

  const purchaseMut = usePurchaseMembership(selectedCustomer?.customer_id)
  const purchaseSubscriptionMut = usePurchaseSubscription(selectedCustomer?.customer_id)
  const processPaymentMut = useProcessPayment(shopId)
  const addCreditMut = useAddCredit(selectedCustomer?.customer_id ?? '')

  const toggleMembership = (plan: MembershipPlan) => {
    setMembershipItems((prev) =>
      prev.some((m) => m.planId === plan.plan_id)
        ? prev.filter((m) => m.planId !== plan.plan_id)
        : [...prev, { planId: plan.plan_id, name: plan.name, price: plan.price }]
    )
  }
  const removeMembership = (planId: string) => {
    setMembershipItems((prev) => prev.filter((m) => m.planId !== planId))
  }

  const toggleSubscription = (plan: SubscriptionPlan) => {
    setSubscriptionItems((prev) =>
      prev.some((s) => s.planId === plan.plan_id)
        ? prev.filter((s) => s.planId !== plan.plan_id)
        : [...prev, { planId: plan.plan_id, name: plan.name, price: plan.price }]
    )
  }
  const removeSubscription = (planId: string) => {
    setSubscriptionItems((prev) => prev.filter((s) => s.planId !== planId))
  }

  const toggleBooking = (b: Booking) => {
    setBookingAmounts((prev) => {
      if (b.booking_id in prev) {
        const next = { ...prev }
        delete next[b.booking_id]
        return next
      }
      return { ...prev, [b.booking_id]: String(b.unpaid_amount) }
    })
  }
  const removeBooking = (bookingId: string) => {
    setBookingAmounts((prev) => {
      const next = { ...prev }
      delete next[bookingId]
      return next
    })
  }
  const updateBookingAmount = (b: Booking, raw: string) => {
    const digits = stripToDigits(raw)
    const capped = digits === '' ? digits : String(Math.min(Number(digits), b.unpaid_amount))
    setBookingAmounts((prev) => ({ ...prev, [b.booking_id]: capped }))
  }

  const membershipTotal = membershipItems.reduce((sum, m) => sum + m.price, 0)
  const subscriptionTotal = subscriptionItems.reduce((sum, s) => sum + s.price, 0)
  const unpaidTotal = Object.values(bookingAmounts).reduce((sum, a) => sum + (Number(a) || 0), 0)
  const creditAmountNum = Number(creditAmount) || 0
  const grandTotal = membershipTotal + subscriptionTotal + unpaidTotal + creditAmountNum
  const selectedBookings = unpaidBookings.filter((b) => b.booking_id in bookingAmounts)
  const hasCartItems = membershipItems.length > 0 || subscriptionItems.length > 0 || selectedBookings.length > 0 || creditAmountNum > 0

  const linesTotal = lines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0)
  const canConfirm = grandTotal > 0 && linesTotal === grandTotal

  const addLine = (method: PaymentMethod) => {
    if (grandTotal === 0) return
    if (lines.length >= MAX_LINES) {
      toast.warning(`결제 수단은 최대 ${MAX_LINES}개까지만 나눠 추가할 수 있어요`)
      return
    }
    const remaining = Math.max(grandTotal - linesTotal, 0)
    setLines((prev) => [
      ...prev,
      { id: crypto.randomUUID(), method, amount: remaining > 0 ? String(remaining) : '' },
    ])
  }
  const removeLine = (id: string) => setLines((prev) => prev.filter((l) => l.id !== id))
  const updateLineAmount = (id: string, amount: string) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, amount: stripToDigits(amount) } : l)))
  }

  const handleConfirm = async () => {
    if (!selectedCustomer || !canConfirm) return

    const targets: { type: 'membership' | 'subscription' | 'booking' | 'credit'; amount: number; booking?: Booking; planId?: string }[] = []
    for (const m of membershipItems) targets.push({ type: 'membership', amount: m.price, planId: m.planId })
    for (const s of subscriptionItems) targets.push({ type: 'subscription', amount: s.price, planId: s.planId })
    for (const b of selectedBookings) {
      const amt = Number(bookingAmounts[b.booking_id]) || 0
      if (amt > 0) targets.push({ type: 'booking', amount: amt, booking: b })
    }
    if (creditAmountNum > 0) targets.push({ type: 'credit', amount: creditAmountNum })

    const allocations = allocatePayments(lines, targets.map((t) => t.amount))

    // 수납 이력에서 "회원권 1개 + 서비스 1개"처럼 한 번에 합쳐 보여주기 위한 꼬리표 — 항목이
    // 하나뿐이어도 항상 부여(나중에 영수증번호 기반 조회 등에도 쓸 수 있게)
    const checkoutId = crypto.randomUUID()

    try {
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i]
        const payments = allocations[i]
        if (t.type === 'membership' && t.planId) {
          await purchaseMut.mutateAsync({ planId: t.planId, payments, checkoutId })
        } else if (t.type === 'subscription' && t.planId) {
          await purchaseSubscriptionMut.mutateAsync({ planId: t.planId, payments, checkoutId })
        } else if (t.type === 'booking' && t.booking) {
          await processPaymentMut.mutateAsync({
            id: t.booking.booking_id,
            req: {
              total_amount: t.booking.total_amount,
              discount_amount: t.booking.discount_amount,
              payments,
              updated_payments: [],
              deleted_payment_ids: [],
              note: t.booking.note,
              reset_confirmation: false,
              apply_credit_amount: 0,
              checkout_id: checkoutId,
            },
          })
        } else if (t.type === 'credit') {
          await addCreditMut.mutateAsync({ id: selectedCustomer.customer_id, payments, checkoutId })
        }
      }
      toast.success('수납이 완료됐어요')
      resetCart()
    } catch {
      toast.error('수납 처리 중 일부 항목이 실패했어요. 내역을 확인해주세요')
    }
  }

  const isPending = purchaseMut.isPending || purchaseSubscriptionMut.isPending || processPaymentMut.isPending || addCreditMut.isPending

  return (
    <div className={styles.page}>
      <AdminPageHeader title="수납 처리" subtitle="예약 없이 바로 처리하는 수납이에요" />

      <div className={styles.searchCard}>
        <CustomerSearchField customerList={customerList} onSelect={handleSelectCustomer} />
      </div>

      {selectedCustomer && (
        <div key={selectedCustomer.customer_id} className={styles.body}>
          <div className={styles.formColumn}>
            <div className={styles.summaryCard}>
              <div className={styles.summaryTop}>
                <span className={styles.summaryName}>{selectedCustomer.name}</span>
              </div>
              <div className={styles.summaryRow}>
                <span className={styles.summaryLabel}>연락처</span>
                <span className={styles.summaryMeta}>{formatPhoneNumber(selectedCustomer.phone)}</span>
              </div>
              {(selectedCustomer.birth_date || selectedCustomer.gender) && (
                <div className={styles.summaryRow}>
                  <span className={styles.summaryLabel}>생년월일 / 성별</span>
                  <div className={styles.summaryMetaWithBadge}>
                    <span className={styles.summaryMeta}>{formatBirthDate(selectedCustomer.birth_date)}</span>
                    {selectedCustomer.gender && (
                      <>
                        <span className={styles.summaryMeta}>/</span>
                        <StatusBadge
                          label={genderLabel[selectedCustomer.gender] ?? selectedCustomer.gender}
                          variant={selectedCustomer.gender === 'MALE' ? 'info' : 'danger'}
                        />
                      </>
                    )}
                  </div>
                </div>
              )}
              {(() => {
                const net = selectedCustomer.credit_amount - selectedCustomer.unpaid_amount
                const netLabel = net >= 0 ? '선결제 잔액' : '미수금'
                return (
                  <div className={styles.summaryRow}>
                    <span className={styles.summaryLabel}>{netLabel}</span>
                    <StatusBadge
                      label={`${Math.abs(net).toLocaleString()}원`}
                      variant={net > 0 ? 'success' : net < 0 ? 'warning' : 'neutral'}
                    />
                  </div>
                )
              })()}
            </div>

            <div className={styles.actionGrid}>
              <button
                type="button"
                className={`${styles.actionBtn} ${membershipItems.length > 0 ? styles.actionBtnActive : ''}`}
                onClick={() => setOpenModal('membership')}
              >
                <MdCardGiftcard size={22} />
                회원권 판매
              </button>
              <button
                type="button"
                className={`${styles.actionBtn} ${subscriptionItems.length > 0 ? styles.actionBtnActive : ''}`}
                onClick={() => setOpenModal('subscription')}
              >
                <MdAutorenew size={22} />
                구독 판매
              </button>
              <button
                type="button"
                className={`${styles.actionBtn} ${selectedBookings.length > 0 ? styles.actionBtnActive : ''}`}
                onClick={() => setOpenModal('unpaid')}
              >
                <MdReceiptLong size={22} />
                미수금 받기
              </button>
              <button
                type="button"
                className={`${styles.actionBtn} ${creditAmountNum > 0 ? styles.actionBtnActive : ''}`}
                onClick={() => setOpenModal('credit')}
              >
                <MdPayments size={22} />
                선결제 충전
              </button>
            </div>

            <div className={styles.section}>
              <div className={styles.field}>
                <label className={styles.label}>결제 방법</label>
                <div className={styles.methodGrid}>
                  {paymentMethods.map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      className={`${styles.methodBtn} ${(lines.length >= MAX_LINES || grandTotal === 0) ? styles.methodBtnDisabled : ''}`}
                      onClick={() => addLine(m.value)}
                    >
                      <m.icon size={18} />
                      {m.label}
                    </button>
                  ))}
                </div>
                <span className={styles.helper}>카드/현금을 나눠 결제했으면 버튼을 여러 번 눌러 줄을 추가하세요.</span>
              </div>

              <div className={styles.lineBox}>
                {lines.length === 0 && (
                  <span className={styles.lineEmpty}>
                    {grandTotal === 0 ? '먼저 위에서 항목을 선택하세요' : '위에서 결제 방법을 눌러 추가하세요'}
                  </span>
                )}
                {lines.map((line) => {
                  const method = paymentMethods.find((m) => m.value === line.method)
                  return (
                  <div key={line.id} className={styles.lineRow}>
                    <button type="button" className={styles.lineRemoveBtn} onClick={() => removeLine(line.id)}>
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
              </div>

              <div className={styles.lineTotalRow}>
                <span className={styles.label}>결제 수단 금액 합계</span>
                <span className={linesTotal > 0 && linesTotal === grandTotal ? styles.lineTotalMatch : styles.lineTotalMismatch}>
                  {linesTotal.toLocaleString()}원
                </span>
              </div>

              <span className={styles.mismatchWarning}>
                {grandTotal > 0 && linesTotal !== grandTotal
                  ? "'입력한 금액 합계'와 '총 수납 금액'이 일치해야 합니다."
                  : ' '}
              </span>
            </div>
          </div>

          <div className={styles.cartColumn}>
            <div className={`${styles.section} ${styles.cartCard}`}>
              <div className={styles.field}>
                <label className={styles.label}>수납해야 할 내역</label>
                <div className={styles.cartBox}>
                  {!hasCartItems ? (
                    <span className={styles.cartEmpty}>위에서 항목을 선택하면 여기 표시돼요</span>
                  ) : (
                    <div className={styles.cartItemsList}>
                      {membershipItems.map((m) => (
                        <div key={m.planId} className={styles.cartRow}>
                          <button type="button" className={styles.lineRemoveBtn} onClick={() => removeMembership(m.planId)}>
                            <MdClose size={14} />
                          </button>
                          <MdCardGiftcard size={16} className={styles.lineMethodIcon} />
                          <span className={styles.cartLabel}>회원권 · {m.name}</span>
                          <span className={styles.cartAmount}>{m.price.toLocaleString()}원</span>
                        </div>
                      ))}
                      {subscriptionItems.map((s) => (
                        <div key={s.planId} className={styles.cartRow}>
                          <button type="button" className={styles.lineRemoveBtn} onClick={() => removeSubscription(s.planId)}>
                            <MdClose size={14} />
                          </button>
                          <MdAutorenew size={16} className={styles.lineMethodIcon} />
                          <span className={styles.cartLabel}>구독 · {s.name}</span>
                          <span className={styles.cartAmount}>{s.price.toLocaleString()}원</span>
                        </div>
                      ))}
                      {selectedBookings.map((b) => (
                        <div key={b.booking_id} className={styles.cartRow}>
                          <button type="button" className={styles.lineRemoveBtn} onClick={() => removeBooking(b.booking_id)}>
                            <MdClose size={14} />
                          </button>
                          <MdReceiptLong size={16} className={styles.lineMethodIcon} />
                          <span className={styles.cartLabel}>미수금 · {b.service_name}</span>
                          <div className={styles.bookingAmountWrap}>
                            <input
                              className={styles.bookingAmountInput}
                              type="text"
                              inputMode="numeric"
                              value={formatDisplay(bookingAmounts[b.booking_id] ?? '')}
                              onChange={(e) => updateBookingAmount(b, e.target.value)}
                            />
                            <span className={styles.bookingAmountUnit}>원</span>
                          </div>
                        </div>
                      ))}
                      {creditAmountNum > 0 && (
                        <div className={styles.cartRow}>
                          <button type="button" className={styles.lineRemoveBtn} onClick={() => setCreditAmount('')}>
                            <MdClose size={14} />
                          </button>
                          <MdPayments size={16} className={styles.lineMethodIcon} />
                          <span className={styles.cartLabel}>선결제 충전</span>
                          <span className={styles.cartAmount}>{creditAmountNum.toLocaleString()}원</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className={styles.cartRowTotal}>
                <span className={styles.cartLabel}>총 수납 금액</span>
                <span className={styles.cartAmount}>{grandTotal.toLocaleString()}원</span>
              </div>

              <button
                type="button"
                className={styles.confirmBtn}
                disabled={!canConfirm || isPending}
                onClick={handleConfirm}
              >
                수납 확인
              </button>
            </div>
          </div>
        </div>
      )}

      <Modal isOpen={openModal === 'membership'} onClose={() => setOpenModal(null)} title="회원권 판매" size="sm" footer={
        <button type="button" className={styles.confirmBtn} onClick={() => setOpenModal(null)}>완료</button>
      }>
        {activePlans.length === 0 ? (
          <p className={styles.empty}>판매 가능한 회원권 상품이 없어요.</p>
        ) : (
          <div className={styles.modalList}>
            {activePlans.map((p) => {
              const checked = membershipItems.some((m) => m.planId === p.plan_id)
              return (
                <div
                  key={p.plan_id}
                  className={`${styles.modalRow} ${checked ? styles.modalRowChecked : ''}`}
                  onClick={() => toggleMembership(p)}
                >
                  {checked ? <MdCheckBox size={20} /> : <MdCheckBoxOutlineBlank size={20} />}
                  <span className={styles.modalRowName}>{p.name}</span>
                  <span className={styles.modalRowPrice}>{formatPrice(p.price)}</span>
                </div>
              )
            })}
          </div>
        )}
      </Modal>

      <Modal isOpen={openModal === 'subscription'} onClose={() => setOpenModal(null)} title="구독 판매" size="sm" footer={
        <button type="button" className={styles.confirmBtn} onClick={() => setOpenModal(null)}>완료</button>
      }>
        {activeSubscriptionPlans.length === 0 ? (
          <p className={styles.empty}>판매 가능한 구독 상품이 없어요.</p>
        ) : (
          <div className={styles.modalList}>
            {activeSubscriptionPlans.map((p) => {
              const checked = subscriptionItems.some((s) => s.planId === p.plan_id)
              return (
                <div
                  key={p.plan_id}
                  className={`${styles.modalRow} ${checked ? styles.modalRowChecked : ''}`}
                  onClick={() => toggleSubscription(p)}
                >
                  {checked ? <MdCheckBox size={20} /> : <MdCheckBoxOutlineBlank size={20} />}
                  <span className={styles.modalRowName}>{p.name}</span>
                  <span className={styles.modalRowPrice}>{formatPrice(p.price)}</span>
                </div>
              )
            })}
          </div>
        )}
      </Modal>

      <Modal isOpen={openModal === 'unpaid'} onClose={() => setOpenModal(null)} title="미수금 받기" size="sm" footer={
        <button type="button" className={styles.confirmBtn} onClick={() => setOpenModal(null)}>완료</button>
      }>
        {bookingsLoading ? (
          <span className={styles.empty}>불러오는 중...</span>
        ) : unpaidBookings.length === 0 ? (
          <p className={styles.empty}>미수금 예약이 없어요.</p>
        ) : (
          <div className={styles.modalList}>
            {unpaidBookings.map((b) => {
              const checked = b.booking_id in bookingAmounts
              return (
                <div
                  key={b.booking_id}
                  className={`${styles.modalRow} ${styles.modalRowStacked} ${checked ? styles.modalRowChecked : ''}`}
                  onClick={() => toggleBooking(b)}
                >
                  {checked ? <MdCheckBox size={20} /> : <MdCheckBoxOutlineBlank size={20} />}
                  <div className={styles.modalRowBody}>
                    <div className={styles.modalRowTop}>
                      <span className={styles.modalRowName}>{b.service_name}</span>
                      <span className={styles.modalRowMeta}>{b.staff_name || '미배정'}</span>
                    </div>
                    <div className={styles.modalRowTop}>
                      <span className={styles.modalRowMeta}>{b.date} {b.start_time}</span>
                      <span className={styles.modalRowPrice}>{formatPrice(b.unpaid_amount)}</span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Modal>

      <Modal isOpen={openModal === 'credit'} onClose={() => setOpenModal(null)} title="선결제 충전" size="sm" footer={
        <button type="button" className={styles.confirmBtn} onClick={() => setOpenModal(null)}>완료</button>
      }>
        <div className={styles.field}>
          <label className={styles.label}>충전 금액</label>
          <div className={styles.inputUnitWrap}>
            <input
              className={styles.input}
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={formatDisplay(creditAmount)}
              onChange={(e) => setCreditAmount(stripToDigits(e.target.value))}
              autoFocus
            />
            <span className={styles.inputUnit}>원</span>
          </div>
        </div>
      </Modal>
    </div>
  )
}

// 선택 후엔 이름만 보여주되(연락처가 같이 붙어있으면 지저분함), 검색은 이름/연락처 둘 다로
// 되게 하려고 범용 SearchSelectField 대신 직접 만듦 — 예약 폼 고객 검색이랑 같은 패턴(키보드 네비 포함)
function CustomerSearchField({ customerList, onSelect }: { customerList: Customer[]; onSelect: (c: Customer) => void }) {
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)
  const wrapRef = useRef<HTMLDivElement>(null)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return []
    // 입력창은 "195-8"처럼 자동으로 하이픈이 붙지만, 저장된 번호 "010-3754-1958"엔 그 조합이
    // 그대로 안 들어있어서 하이픈 빼고 숫자만 비교해야 뒷자리 검색이 맞음
    const digitsOnly = search.replace(/-/g, '')
    return customerList
      .filter((c) => c.name.toLowerCase().includes(q) || c.phone.replace(/-/g, '').includes(digitsOnly))
      .slice(0, 8)
  }, [customerList, search])

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const handlePick = (c: Customer) => {
    setSearch(c.name)
    setOpen(false)
    onSelect(c)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || filtered.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlightedIndex((i) => (i + 1) % filtered.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlightedIndex((i) => (i - 1 + filtered.length) % filtered.length)
    } else if (e.key === 'Enter') {
      const picked = filtered[highlightedIndex]
      if (!picked) return
      e.preventDefault()
      handlePick(picked)
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div className={styles.field}>
      <label className={styles.label}>고객</label>
      <div className={styles.customerWrap} ref={wrapRef}>
        <input
          className={styles.input}
          type="text"
          placeholder="이름 또는 연락처로 검색"
          value={search}
          onChange={(e) => {
            const raw = e.target.value
            // 숫자(와 하이픈)만 입력 중이면 연락처 포맷으로 자동 변환 — 저장된 고객 연락처도
            // 하이픈 포맷이라 그래야 검색이 매칭됨. 이름 검색(한글 등)은 그대로 둠
            const next = /^[0-9-]+$/.test(raw) ? formatPhoneNumber(raw) : raw
            setSearch(next)
            setOpen(true)
            setHighlightedIndex(0)
          }}
          onFocus={() => {
            if (filtered.length > 0) setOpen(true)
            setHighlightedIndex(0)
          }}
          onKeyDown={handleKeyDown}
          autoComplete="off"
        />
        {open && filtered.length > 0 && (
          <div className={styles.customerDropdown}>
            {filtered.map((c, idx) => (
              <button
                key={c.customer_id}
                type="button"
                className={`${styles.customerOption} ${idx === highlightedIndex ? styles.customerOptionActive : ''}`}
                onMouseEnter={() => setHighlightedIndex(idx)}
                onMouseDown={(e) => { e.preventDefault(); handlePick(c) }}
              >
                <span className={styles.customerOptionName}>{c.name}</span>
                <span className={styles.customerOptionPhone}>{formatPhoneNumber(c.phone)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
