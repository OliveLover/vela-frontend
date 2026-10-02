import { useEffect, useState } from 'react'
import Calendar from '../../../components/ui/calendar/Calendar.tsx'
import Modal from '../../../components/ui/modal/Modal.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import SearchSelectField from '../../../components/ui/searchSelect/SearchSelectField.tsx'
import { useCustomerHistories } from '../../../features/customers/api/useCustomerHistory.ts'
import { useCustomerPayments, useSettlePayment } from '../../../features/customers/api/useCustomerPayments.ts'
import { useAuthStore } from '../../../store/authStore.ts'
import type {
  Customer,
  CustomerInput,
  Gender,
  PaymentHistory,
} from '../../../features/customers/types.ts'
import styles from './CustomerFormModal.module.css'
import TreatmentHistoryModal from './TreatmentHistoryModal.tsx'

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

type Tab = 'basic' | 'history' | 'payment'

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
  const settleMut = useSettlePayment(customer?.customer_id, user?.userId)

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
        size="md"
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
              결제 이력
              {(customer?.unpaid_amount ?? 0) > 0 && (
                <span className={styles.tabUnpaidBadge}>미수금</span>
              )}
            </button>
          </div>
        )}

        {/* 기본 정보 */}
        {activeTab === 'basic' && (
          <div className={styles.form}>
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

            <div className={styles.field}>
              <label className={styles.label}>메모</label>
              <textarea
                className={styles.textarea}
                placeholder="고객 메모 (알러지, 선호 스타일 등)"
                value={form.memo}
                onChange={(e) => setForm({ ...form, memo: e.target.value })}
                rows={3}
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

                {form.is_blacklisted && (
                  <div className={styles.field}>
                    <label className={styles.label}>블랙리스트 사유</label>
                    <input
                      className={styles.input}
                      type="text"
                      placeholder="사유를 입력하세요"
                      value={form.blacklist_reason}
                      onChange={(e) =>
                        setForm({ ...form, blacklist_reason: e.target.value })
                      }
                    />
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* 시술 히스토리 */}
        {activeTab === 'history' && (
          <div className={styles.historyWrap}>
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

        {/* 결제 이력 */}
        {activeTab === 'payment' && (
          <div className={styles.paymentWrap}>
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
                  <p className={styles.empty}>결제 내역이 없습니다</p>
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
    </>
  )
}
