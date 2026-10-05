import { useEffect, useMemo, useState } from 'react'
import { MdSearch } from 'react-icons/md'
import Calendar from '../../../components/ui/calendar/Calendar.tsx'
import Modal from '../../../components/ui/modal/Modal.tsx'
import Pagination from '../../../components/ui/pagination/Pagination.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import SearchSelectField from '../../../components/ui/searchSelect/SearchSelectField.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import { useCustomerHistories } from '../../../features/customers/api/useCustomerHistory.ts'
import { useCustomerPayments, useSettlePayment } from '../../../features/customers/api/useCustomerPayments.ts'
import {
  useAdjustCustomerMembership,
  useCustomerMemberships,
} from '../../../features/memberships/api/useMemberships.ts'
import type { CustomerMembership, CustomerMembershipOverview, MembershipType } from '../../../features/memberships/types.ts'
import {
  useAdjustCustomerSubscriptionExpiry,
  useAdjustCustomerSubscriptionItem,
  useCustomerSubscriptions,
} from '../../../features/subscriptions/api/useSubscriptions.ts'
import type { CustomerSubscription } from '../../../features/subscriptions/types.ts'
import { useAuthStore } from '../../../store/authStore.ts'
import type {
  Customer,
  CustomerInput,
  Gender,
  PaymentHistory,
} from '../../../features/customers/types.ts'
import MembershipDetailModal from '../memberships/MembershipDetailModal.tsx'
import SubscriptionAdjustModal, { type SubscriptionAdjustDetail } from '../subscriptions/SubscriptionAdjustModal.tsx'
import styles from './CustomerFormModal.module.css'
import TreatmentHistoryModal from './TreatmentHistoryModal.tsx'

const membershipTypeLabel: Record<MembershipType, string> = { AMOUNT: '금액형', COUNT: '횟수형' }

function formatMembershipUsage(m: CustomerMembership): string {
  if (m.type === 'AMOUNT') {
    return `${(m.remaining_amount ?? 0).toLocaleString()} / ${(m.total_amount ?? 0).toLocaleString()}원`
  }
  return `${m.remaining_count ?? 0} / ${m.total_count ?? 0}회`
}

function formatMembershipPeriod(m: CustomerMembership): string {
  return `${formatDate(m.purchased_at)} ~ ${m.expires_at ? formatDate(m.expires_at) : '무기한'}`
}

function isMembershipExhausted(m: CustomerMembership): boolean {
  const remaining = m.type === 'AMOUNT' ? (m.remaining_amount ?? 0) : (m.remaining_count ?? 0)
  return remaining <= 0
}

// 구독은 항목(서비스)별로 잔여량이 갈리므로, 모든 항목이 소진됐을 때만 "소진"으로 침
function isSubscriptionExhausted(s: CustomerSubscription): boolean {
  if (s.items.length === 0) return false
  return s.items.every((item) => (item.type === 'AMOUNT' ? (item.remaining_amount ?? 0) : (item.remaining_count ?? 0)) <= 0)
}

// 오래전에 만료된 회원권/구독까지 계속 쌓이면 목록이 끝없이 길어지므로, 만료일로부터 3개월까지만 보여줌
function getRetentionCutoff(): Date {
  const cutoff = new Date()
  cutoff.setMonth(cutoff.getMonth() - 3)
  return cutoff
}

// 카드 높이를 회원권과 맞추려고 항목별 리스트 대신 "N/총M회차" 한 줄로 요약함 — 주기는 항목들이
// 공유한다고 가정하고(구독 하나에 항목마다 다른 주기를 쓰는 경우는 없음) 첫 항목 기준으로 계산
function getSubscriptionCycleLabel(s: CustomerSubscription): string {
  const unit = s.items[0]?.cycle_unit
  if (!unit) return '-'

  const purchased = new Date(s.purchased_at)
  const expires = new Date(s.expires_at)
  const now = new Date()

  let totalCycles: number
  let elapsedCycles: number

  if (unit === 'MONTH') {
    totalCycles =
      (expires.getFullYear() - purchased.getFullYear()) * 12 +
      (expires.getMonth() - purchased.getMonth())
    elapsedCycles =
      (now.getFullYear() - purchased.getFullYear()) * 12 +
      (now.getMonth() - purchased.getMonth()) +
      (now.getDate() >= purchased.getDate() ? 0 : -1)
  } else {
    const msPerWeek = 7 * 24 * 60 * 60 * 1000
    totalCycles = Math.round((expires.getTime() - purchased.getTime()) / msPerWeek)
    elapsedCycles = Math.floor((now.getTime() - purchased.getTime()) / msPerWeek)
  }

  totalCycles = Math.max(1, totalCycles)
  const currentCycle = s.is_expired ? totalCycles : Math.min(totalCycles, Math.max(1, elapsedCycles + 1))
  return `${currentCycle} / ${totalCycles}회차`
}

type StatusFilter = 'EXPIRED' | 'EXHAUSTED'

// 고정 높이 탭 패널에 카드 3개가 깔끔하게 들어가는 선이라 페이지당 3개로 맞춤
const PAGE_SIZE = 3

const paymentMethodLabel: Record<PaymentHistory['payment_method'], string> = {
  cash: '현금',
  card: '카드',
  transfer: '계좌이체',
  unpaid: '미수금',
}

interface CustomerFormModalProps {
  isOpen: boolean
  onClose: () => void
  customer: Customer | null
  canManage: boolean
  onSave: (data: CustomerInput) => void
  initialName?: string
}

type Tab = 'basic' | 'history' | 'payment' | 'membership' | 'subscription'

const defaultForm = {
  name: '',
  phone: '',
  memo: '',
  birth_date: undefined as string | undefined,
  gender: undefined as Gender | undefined,
  last_visited_at: undefined as string | undefined,
  is_blacklisted: false,
  blacklist_reason: '',
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('ko-KR')
}

function formatPrice(amount: number) {
  return `₩${amount.toLocaleString()}`
}

function formatPhone(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 11)
  if (digits.startsWith('02')) {
    if (digits.length < 3) return digits
    if (digits.length < 6) return `${digits.slice(0, 2)}-${digits.slice(2)}`
    if (digits.length < 10) return `${digits.slice(0, 2)}-${digits.slice(2, 5)}-${digits.slice(5)}`
    return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6, 10)}`
  }
  if (digits.length < 4) return digits
  if (digits.length < 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`
  if (digits.length < 11) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`
}

// 미수금 처리 모달
interface SettleModalProps {
  payment: PaymentHistory
  onClose: () => void
  onConfirm: (paymentId: string, amount: number) => void
  isPending: boolean
}

function SettleModal({ payment, onClose, onConfirm, isPending }: SettleModalProps) {
  const remaining = payment.amount - payment.paid_amount
  const [inputAmount, setInputAmount] = useState(String(remaining))

  const handleConfirm = () => {
    const amount = Number(inputAmount)
    if (amount <= 0 || amount > remaining) return
    onConfirm(payment.payment_id, amount)
  }

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title="미수금 처리"
      size="sm"
      footer={
        <>
          <button className={styles.cancelBtn} onClick={onClose} disabled={isPending}>
            취소
          </button>
          <button className={styles.saveBtn} onClick={handleConfirm} disabled={isPending}>
            {isPending ? '처리중...' : '처리'}
          </button>
        </>
      }
    >
      <div className={styles.settleForm}>
        <div className={styles.settleInfo}>
          <div className={styles.settleRow}>
            <span className={styles.settleLabel}>서비스</span>
            <span className={styles.settleValue}>{payment.service_name}</span>
          </div>
          <div className={styles.settleRow}>
            <span className={styles.settleLabel}>총 금액</span>
            <span className={styles.settleValue}>
              {formatPrice(payment.amount)}
            </span>
          </div>
          <div className={styles.settleRow}>
            <span className={styles.settleLabel}>기 납부</span>
            <span className={styles.settleValue}>
              {formatPrice(payment.paid_amount)}
            </span>
          </div>
          <div className={styles.settleRow}>
            <span className={styles.settleLabel}>미수금</span>
            <span className={`${styles.settleValue} ${styles.unpaidText}`}>
              {formatPrice(remaining)}
            </span>
          </div>
        </div>
        <div className={styles.field}>
          <label className={styles.label}>받은 금액</label>
          <input
            className={styles.input}
            type="number"
            value={inputAmount}
            max={remaining}
            onChange={(e) => setInputAmount(e.target.value)}
          />
          <span className={styles.hint}>최대 {formatPrice(remaining)}</span>
        </div>
      </div>
    </Modal>
  )
}

export default function CustomerFormModal({
  isOpen,
  onClose,
  customer,
  canManage,
  onSave,
  initialName,
}: CustomerFormModalProps) {
  const [activeTab, setActiveTab] = useState<Tab>('basic')
  const [form, setForm] = useState(defaultForm)
  const [historyModalOpen, setHistoryModalOpen] = useState(false)
  const [selectedDate, setSelectedDate] = useState<string>('')
  const [settlingPayment, setSettlingPayment] = useState<PaymentHistory | null>(null)

  const { data: histories = [], isLoading: historiesLoading } = useCustomerHistories(
    customer?.customer_id
  )
  const { data: paymentHistories = [], isLoading: paymentsLoading } = useCustomerPayments(
    customer?.customer_id
  )
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const settleMut = useSettlePayment(customer?.customer_id, user?.userId)

  const { data: memberships = [], isLoading: membershipsLoading } = useCustomerMemberships(customer?.customer_id)
  const { data: subscriptions = [], isLoading: subscriptionsLoading } = useCustomerSubscriptions(customer?.customer_id)
  const adjustMembershipMut = useAdjustCustomerMembership(userId)
  const adjustSubExpiryMut = useAdjustCustomerSubscriptionExpiry(userId)
  const adjustSubItemMut = useAdjustCustomerSubscriptionItem(userId)
  const [membershipModalOpen, setMembershipModalOpen] = useState(false)
  const [selectedMembership, setSelectedMembership] = useState<CustomerMembershipOverview | null>(null)
  const [subscriptionModalOpen, setSubscriptionModalOpen] = useState(false)
  const [selectedSubscription, setSelectedSubscription] = useState<SubscriptionAdjustDetail | null>(null)

  const [membershipSearch, setMembershipSearch] = useState('')
  const [membershipFilters, setMembershipFilters] = useState<Set<StatusFilter>>(new Set())
  const [membershipPage, setMembershipPage] = useState(0)
  // 검색/필터가 바뀌면 이전 페이지 번호가 더 이상 유효하지 않을 수 있어서 1페이지로 되돌림
  const changeMembershipSearch = (v: string) => {
    setMembershipSearch(v)
    setMembershipPage(0)
  }
  const toggleMembershipFilter = (f: StatusFilter) => {
    setMembershipFilters((prev) => {
      const next = new Set(prev)
      if (next.has(f)) next.delete(f)
      else next.add(f)
      return next
    })
    setMembershipPage(0)
  }
  const filteredMemberships = useMemo(() => {
    const q = membershipSearch.trim().toLowerCase()
    const cutoff = getRetentionCutoff()
    return memberships.filter((m) => {
      if (m.expires_at && new Date(m.expires_at) < cutoff) return false
      if (q && !m.name.toLowerCase().includes(q)) return false
      if (membershipFilters.size === 0) return true
      return (
        (membershipFilters.has('EXPIRED') && m.is_expired) ||
        (membershipFilters.has('EXHAUSTED') && isMembershipExhausted(m))
      )
    })
  }, [memberships, membershipSearch, membershipFilters])
  const membershipTotalPages = Math.max(1, Math.ceil(filteredMemberships.length / PAGE_SIZE))
  const pagedMemberships = filteredMemberships.slice(
    membershipPage * PAGE_SIZE,
    (membershipPage + 1) * PAGE_SIZE
  )

  const [subscriptionSearch, setSubscriptionSearch] = useState('')
  const [subscriptionFilters, setSubscriptionFilters] = useState<Set<StatusFilter>>(new Set())
  const [subscriptionPage, setSubscriptionPage] = useState(0)
  const changeSubscriptionSearch = (v: string) => {
    setSubscriptionSearch(v)
    setSubscriptionPage(0)
  }
  const toggleSubscriptionFilter = (f: StatusFilter) => {
    setSubscriptionFilters((prev) => {
      const next = new Set(prev)
      if (next.has(f)) next.delete(f)
      else next.add(f)
      return next
    })
    setSubscriptionPage(0)
  }
  const filteredSubscriptions = useMemo(() => {
    const q = subscriptionSearch.trim().toLowerCase()
    const cutoff = getRetentionCutoff()
    return subscriptions.filter((s) => {
      if (new Date(s.expires_at) < cutoff) return false
      if (q && !s.name.toLowerCase().includes(q)) return false
      if (subscriptionFilters.size === 0) return true
      return (
        (subscriptionFilters.has('EXPIRED') && s.is_expired) ||
        (subscriptionFilters.has('EXHAUSTED') && isSubscriptionExhausted(s))
      )
    })
  }, [subscriptions, subscriptionSearch, subscriptionFilters])
  const subscriptionTotalPages = Math.max(1, Math.ceil(filteredSubscriptions.length / PAGE_SIZE))
  const pagedSubscriptions = filteredSubscriptions.slice(
    subscriptionPage * PAGE_SIZE,
    (subscriptionPage + 1) * PAGE_SIZE
  )

  const openMembershipModal = (m: CustomerMembership) => {
    if (!customer) return
    setSelectedMembership({
      ...m,
      customer_id: customer.customer_id,
      customer_name: customer.name,
      customer_phone: customer.phone,
    })
    setMembershipModalOpen(true)
  }
  const handleSaveMembership = (membershipId: string, expiresAt: string | null, remainingValue: number) => {
    adjustMembershipMut.mutate({ membershipId, expiresAt, remainingValue, customerId: customer?.customer_id })
  }
  const openSubscriptionModal = (s: CustomerSubscription) => {
    if (!customer) return
    setSelectedSubscription({
      ...s,
      customer_name: customer.name,
      customer_phone: customer.phone,
    })
    setSubscriptionModalOpen(true)
  }
  // 모달에서 순서대로 await하므로 mutateAsync로 완료를 기다릴 수 있게 함(동시에 여러 건 보내면
  // 캐시 재조회 응답이 역전되는 문제 방지 — SubscriptionAdjustModal.handleSave 주석 참고)
  const handleSaveSubscriptionExpiry = (subscriptionId: string, expiresAt: string) =>
    adjustSubExpiryMut.mutateAsync({ subscriptionId, expiresAt, customerId: customer?.customer_id })
  const handleSaveSubscriptionItem = (itemId: string, remainingValue: number) =>
    adjustSubItemMut.mutateAsync({ itemId, remainingValue, customerId: customer?.customer_id })

  const historiesByDate = histories.reduce<Record<string, typeof histories>>(
    (acc, h) => {
      if (!acc[h.date]) acc[h.date] = []
      acc[h.date].push(h)
      return acc
    },
    {}
  )

  const calendarEvents = Object.entries(historiesByDate).map(
    ([date, items]) => ({ date, count: items.length })
  )

  useEffect(() => {
    if (customer) {
      setForm({
        name: customer.name,
        phone: customer.phone,
        memo: customer.memo ?? '',
        birth_date: customer.birth_date,
        gender: customer.gender,
        last_visited_at: customer.last_visited_at,
        is_blacklisted: customer.is_blacklisted,
        blacklist_reason: customer.blacklist_reason ?? '',
      })
    } else {
      setForm({ ...defaultForm, name: initialName ?? '' })
    }
    setActiveTab('basic')
    setMembershipSearch('')
    setMembershipFilters(new Set())
    setMembershipPage(0)
    setSubscriptionSearch('')
    setSubscriptionFilters(new Set())
    setSubscriptionPage(0)
  }, [customer, isOpen, initialName])

  const handleDateClick = (date: string) => {
    if (historiesByDate[date]) {
      setSelectedDate(date)
      setHistoryModalOpen(true)
    }
  }

  const handleSettle = (paymentId: string, amount: number) => {
    settleMut.mutate({ paymentId, amount }, {
      onSuccess: () => setSettlingPayment(null),
    })
  }

  const unpaidTotal = paymentHistories
    .filter((p) => !p.is_settled)
    .reduce((s, p) => s + (p.amount - p.paid_amount), 0)

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={customer ? '고객 상세' : '고객 추가'}
        size={customer ? 'lg' : 'md'}
        footer={
          activeTab === 'basic' ? (
            <>
              <button className={styles.cancelBtn} onClick={onClose}>
                취소
              </button>
              <button className={styles.saveBtn} onClick={() => onSave(form)}>
                저장
              </button>
            </>
          ) : (
            <button className={styles.cancelBtn} onClick={onClose}>
              닫기
            </button>
          )
        }
      >
        {customer && (
          <div className={styles.tabs}>
            <button
              className={`${styles.tab} ${activeTab === 'basic' ? styles.tabActive : ''}`}
              onClick={() => setActiveTab('basic')}
            >
              기본 정보
            </button>
            <button
              className={`${styles.tab} ${activeTab === 'history' ? styles.tabActive : ''}`}
              onClick={() => setActiveTab('history')}
            >
              시술 히스토리
            </button>
            <button
              className={`${styles.tab} ${activeTab === 'payment' ? styles.tabActive : ''}`}
              onClick={() => setActiveTab('payment')}
            >
              수납 이력
              {(customer?.unpaid_amount ?? 0) > 0 && (
                <span className={styles.tabUnpaidBadge}>미수금</span>
              )}
            </button>
            {canManage && (
              <button
                className={`${styles.tab} ${activeTab === 'membership' ? styles.tabActive : ''}`}
                onClick={() => setActiveTab('membership')}
              >
                회원권
              </button>
            )}
            {canManage && (
              <button
                className={`${styles.tab} ${activeTab === 'subscription' ? styles.tabActive : ''}`}
                onClick={() => setActiveTab('subscription')}
              >
                정기구독
              </button>
            )}
          </div>
        )}

        {/* 기본 정보 */}
        {activeTab === 'basic' && (
          <div className={`${styles.form} ${styles.tabPanel}`}>
            <div className={styles.row2}>
              <div className={styles.field}>
                <label className={styles.label}>이름</label>
                <input
                  className={styles.input}
                  type="text"
                  placeholder="홍길동"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>전화번호</label>
                <input
                  className={styles.input}
                  type="tel"
                  placeholder="010-0000-0000"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: formatPhone(e.target.value) })}
                />
              </div>
            </div>

            <div className={styles.row2}>
              <div className={styles.field}>
                <label className={styles.label}>생년월일</label>
                <input
                  className={styles.input}
                  type="date"
                  min="1900-01-01"
                  max={new Date().toISOString().split('T')[0]}
                  value={form.birth_date ?? ''}
                  onChange={(e) => {
                    const raw = e.target.value
                    if (!raw) {
                      setForm({ ...form, birth_date: undefined })
                      return
                    }
                    // 브라우저 연도 입력칸이 4자리 넘게 받아버리는 경우가 있어 앞 4자리로 잘라줌
                    const [year, month, day] = raw.split('-')
                    const clamped = year.length > 4 ? `${year.slice(0, 4)}-${month}-${day}` : raw
                    setForm({ ...form, birth_date: clamped })
                  }}
                />
              </div>
              <SearchSelectField
                label="성별"
                searchable={false}
                value={form.gender ?? ''}
                options={[
                  { id: '', name: '선택 안함' },
                  { id: 'MALE', name: '남성' },
                  { id: 'FEMALE', name: '여성' },
                ]}
                onSelect={(id) =>
                  setForm({ ...form, gender: (id || undefined) as Gender | undefined })
                }
              />
            </div>

            <div className={`${styles.field} ${styles.memoField}`}>
              <label className={styles.label}>메모</label>
              <textarea
                className={`${styles.textarea} ${styles.memoTextarea}`}
                placeholder="고객 메모 (알러지, 선호 스타일 등)"
                value={form.memo}
                onChange={(e) => setForm({ ...form, memo: e.target.value })}
              />
            </div>

            {customer && (
              <div className={styles.statsRow}>
                <div className={styles.statItem}>
                  <span className={styles.statValue}>
                    {customer.visit_count}
                  </span>
                  <span className={styles.statLabel}>방문</span>
                </div>
                <div className={styles.statDivider} />
                <div className={styles.statItem}>
                  <span
                    className={`${styles.statValue} ${customer.no_show_count > 0 ? styles.statDanger : ''}`}
                  >
                    {customer.no_show_count}
                  </span>
                  <span className={styles.statLabel}>노쇼</span>
                </div>
                <div className={styles.statDivider} />
                <div className={styles.statItem}>
                  <span className={styles.statValue}>
                    {customer.cancel_count}
                  </span>
                  <span className={styles.statLabel}>취소</span>
                </div>
                <div className={styles.statDivider} />
                {(() => {
                  // 미수금과 선결제 잔액은 실제 상계(차감)는 직원이 결제 화면에서 직접 선택해야
                  // 일어나지만(그래야 한 예약의 초과결제가 다른 예약 미수금을 몰래 지워버리는 걸
                  // 막을 수 있음), 고객 상세의 요약 숫자까지 둘 다 따로 보여주면 "둘이 합치면
                  // 되는 거 아니야?"라는 혼란을 주므로, 여기서는 순액 하나로만 보여줌
                  const net = customer.credit_amount - customer.unpaid_amount
                  const label = net > 0 ? '선결제 잔액' : '미수금'
                  const amount = Math.abs(net)
                  return (
                    <div className={styles.statItem}>
                      <span
                        className={`${styles.statValue} ${net > 0 ? styles.statCredit : net < 0 ? styles.statUnpaid : ''}`}
                      >
                        {amount > 0 ? formatPrice(amount) : '없음'}
                      </span>
                      <span className={styles.statLabel}>{label}</span>
                    </div>
                  )
                })()}
              </div>
            )}

            {customer && canManage && (
              <>
                <div className={styles.toggleRow}>
                  <span className={styles.label}>블랙리스트</span>
                  <button
                    className={`${styles.toggle} ${form.is_blacklisted ? styles.toggleDanger : ''}`}
                    onClick={() =>
                      setForm({ ...form, is_blacklisted: !form.is_blacklisted })
                    }
                  />
                </div>

                <div className={styles.field}>
                  <input
                    className={styles.input}
                    type="text"
                    placeholder="블랙리스트 사유를 입력하세요"
                    value={form.blacklist_reason}
                    disabled={!form.is_blacklisted}
                    onChange={(e) =>
                      setForm({ ...form, blacklist_reason: e.target.value })
                    }
                  />
                </div>
              </>
            )}
          </div>
        )}

        {/* 시술 히스토리 */}
        {activeTab === 'history' && (
          <div className={`${styles.historyWrap} ${styles.tabPanel}`}>
            {historiesLoading ? (
              <div className={styles.tabLoader}><Spinner /></div>
            ) : histories.length === 0 ? (
              <p className={styles.empty}>시술 내역이 없습니다</p>
            ) : (
              <>
                <p className={styles.calendarHint}>
                  시술 기록이 있는 날짜를 탭하세요
                </p>
                <Calendar
                  events={calendarEvents}
                  onDateClick={handleDateClick}
                />
              </>
            )}
          </div>
        )}

        {/* 수납 이력 */}
        {activeTab === 'payment' && (
          <div className={`${styles.paymentWrap} ${styles.tabPanel}`}>
            {paymentsLoading ? (
              <div className={styles.tabLoader}><Spinner /></div>
            ) : (
              <>
                {unpaidTotal > 0 && (
                  <div className={styles.unpaidSummary}>
                    <span className={styles.unpaidSummaryLabel}>미수금 잔액</span>
                    <span className={styles.unpaidSummaryAmount}>
                      {formatPrice(unpaidTotal)}
                    </span>
                  </div>
                )}
                {paymentHistories.length === 0 ? (
                  <p className={styles.empty}>수납 내역이 없습니다</p>
                ) : (
                  <div className={styles.paymentList}>
                    {paymentHistories.map((p) => {
                      const remaining = p.amount - p.paid_amount
                      return (
                        <div
                          key={p.payment_id}
                          className={`${styles.paymentItem} ${!p.is_settled ? styles.paymentItemUnpaid : ''}`}
                        >
                          <div className={styles.paymentLeft}>
                            <span className={styles.paymentDate}>
                              {formatDate(p.date)}
                            </span>
                            <span className={styles.paymentService}>
                              {p.service_name}
                            </span>
                            {!p.is_settled && p.paid_amount > 0 && (
                              <span className={styles.partialPaid}>
                                {formatPrice(p.paid_amount)} 납부됨
                              </span>
                            )}
                          </div>
                          <div className={styles.paymentRight}>
                            <span
                              className={`${styles.paymentAmount} ${!p.is_settled ? styles.unpaidText : ''}`}
                            >
                              {!p.is_settled
                                ? formatPrice(remaining)
                                : formatPrice(p.amount)}
                            </span>
                            <span
                              className={`${styles.paymentMethod} ${!p.is_settled ? styles.unpaidMethodBadge : ''}`}
                            >
                              {p.is_settled
                                ? paymentMethodLabel[p.payment_method]
                                : '미수금'}
                            </span>
                            {!p.is_settled && (
                              <button
                                className={styles.settleBtn}
                                onClick={() => setSettlingPayment(p)}
                              >
                                미수금 처리
                              </button>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* 회원권 */}
        {activeTab === 'membership' && (
          <div className={styles.tabPanel}>
            <div className={styles.listToolbar}>
              <div className={styles.listSearchWrap}>
                <MdSearch size={16} className={styles.listSearchIcon} />
                <input
                  className={styles.listSearchInput}
                  type="text"
                  placeholder="회원권 이름으로 검색"
                  value={membershipSearch}
                  onChange={(e) => changeMembershipSearch(e.target.value)}
                />
              </div>
              <div className={styles.filterChips}>
                <button
                  className={`${styles.filterChip} ${membershipFilters.has('EXPIRED') ? styles.filterChipActive : ''}`}
                  onClick={() => toggleMembershipFilter('EXPIRED')}
                >
                  만료
                </button>
                <button
                  className={`${styles.filterChip} ${membershipFilters.has('EXHAUSTED') ? styles.filterChipActive : ''}`}
                  onClick={() => toggleMembershipFilter('EXHAUSTED')}
                >
                  소진
                </button>
              </div>
            </div>
            <p className={styles.retentionNotice}>만료일로부터 3개월 이내인 회원권만 조회돼요</p>
            {membershipsLoading ? (
              <div className={styles.tabLoader}><Spinner /></div>
            ) : filteredMemberships.length === 0 ? (
              <p className={styles.empty}>
                {memberships.length === 0 ? '보유한 회원권이 없어요' : '조건에 맞는 회원권이 없어요'}
              </p>
            ) : (
              <>
                <div className={styles.cardListScroll}>
                  <div className={styles.cardList}>
                    {pagedMemberships.map((m) => (
                      <div key={m.membership_id} className={styles.card}>
                        <div className={styles.cardHeader}>
                          <div className={styles.cardLeft}>
                            <span className={styles.cardName}>{m.name}</span>
                            <StatusBadge
                              label={membershipTypeLabel[m.type]}
                              variant={m.type === 'AMOUNT' ? 'info' : 'teal'}
                            />
                            {m.is_expired && <StatusBadge label="만료" variant="neutral" />}
                          </div>
                          <button className={styles.editBtn} onClick={() => openMembershipModal(m)}>
                            <MdSearch size={16} />
                          </button>
                        </div>
                        <div className={styles.cardBody}>
                          <div className={styles.cardRow}>
                            <span className={styles.cardLabel}>사용량</span>
                            <span className={styles.cardValue}>{formatMembershipUsage(m)}</span>
                          </div>
                          <div className={styles.cardRow}>
                            <span className={styles.cardLabel}>유효기간</span>
                            <span className={styles.cardValue}>{formatMembershipPeriod(m)}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <Pagination
                  page={membershipPage}
                  totalPages={membershipTotalPages}
                  total={filteredMemberships.length}
                  onChange={setMembershipPage}
                />
              </>
            )}
          </div>
        )}

        {/* 정기구독 */}
        {activeTab === 'subscription' && (
          <div className={styles.tabPanel}>
            <div className={styles.listToolbar}>
              <div className={styles.listSearchWrap}>
                <MdSearch size={16} className={styles.listSearchIcon} />
                <input
                  className={styles.listSearchInput}
                  type="text"
                  placeholder="구독 이름으로 검색"
                  value={subscriptionSearch}
                  onChange={(e) => changeSubscriptionSearch(e.target.value)}
                />
              </div>
              <div className={styles.filterChips}>
                <button
                  className={`${styles.filterChip} ${subscriptionFilters.has('EXPIRED') ? styles.filterChipActive : ''}`}
                  onClick={() => toggleSubscriptionFilter('EXPIRED')}
                >
                  만료
                </button>
                <button
                  className={`${styles.filterChip} ${subscriptionFilters.has('EXHAUSTED') ? styles.filterChipActive : ''}`}
                  onClick={() => toggleSubscriptionFilter('EXHAUSTED')}
                >
                  소진
                </button>
              </div>
            </div>
            <p className={styles.retentionNotice}>만료일로부터 3개월 이내인 정기구독만 조회돼요</p>
            {subscriptionsLoading ? (
              <div className={styles.tabLoader}><Spinner /></div>
            ) : filteredSubscriptions.length === 0 ? (
              <p className={styles.empty}>
                {subscriptions.length === 0 ? '보유한 정기구독이 없어요' : '조건에 맞는 정기구독이 없어요'}
              </p>
            ) : (
              <>
                <div className={styles.cardListScroll}>
                  <div className={styles.cardList}>
                    {pagedSubscriptions.map((s) => (
                      <div key={s.subscription_id} className={styles.card}>
                        <div className={styles.cardHeader}>
                          <div className={styles.cardLeft}>
                            <span className={styles.cardName}>{s.name}</span>
                            {s.is_expired && <StatusBadge label="만료" variant="neutral" />}
                          </div>
                          <button className={styles.editBtn} onClick={() => openSubscriptionModal(s)}>
                            <MdSearch size={16} />
                          </button>
                        </div>
                        <div className={styles.cardBody}>
                          <div className={styles.cardRow}>
                            <span className={styles.cardLabel}>유효기간</span>
                            <span className={styles.cardValue}>
                              {formatDate(s.purchased_at)} ~ {formatDate(s.expires_at)}
                            </span>
                          </div>
                          <div className={styles.cardRow}>
                            <span className={styles.cardLabel}>회차</span>
                            <span className={styles.cardValue}>{getSubscriptionCycleLabel(s)}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <Pagination
                  page={subscriptionPage}
                  totalPages={subscriptionTotalPages}
                  total={filteredSubscriptions.length}
                  onChange={setSubscriptionPage}
                />
              </>
            )}
          </div>
        )}
      </Modal>

      <TreatmentHistoryModal
        isOpen={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        date={selectedDate}
        histories={historiesByDate[selectedDate] ?? []}
      />

      {settlingPayment && (
        <SettleModal
          payment={settlingPayment}
          onClose={() => setSettlingPayment(null)}
          onConfirm={handleSettle}
          isPending={settleMut.isPending}
        />
      )}

      <MembershipDetailModal
        isOpen={membershipModalOpen}
        onClose={() => setMembershipModalOpen(false)}
        membership={selectedMembership}
        onSave={handleSaveMembership}
      />

      <SubscriptionAdjustModal
        isOpen={subscriptionModalOpen}
        onClose={() => setSubscriptionModalOpen(false)}
        subscription={selectedSubscription}
        onSaveExpiry={handleSaveSubscriptionExpiry}
        onSaveItem={handleSaveSubscriptionItem}
      />
    </>
  )
}
