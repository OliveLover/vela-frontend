import { useEffect, useState } from 'react'
import Calendar from '../../../components/ui/calendar/Calendar.tsx'
import Modal from '../../../components/ui/modal/Modal.tsx'
import styles from './CustomerFormModal.module.css'
import type { Customer } from './CustomersPage.tsx'
import type { TreatmentHistory } from './TreatmentHistoryModal.tsx'
import TreatmentHistoryModal from './TreatmentHistoryModal.tsx'

export interface PaymentHistory {
  payment_id: string
  date: string
  service_name: string
  amount: number
  paid_amount: number // 실제 받은 금액 (부분 납부 가능)
  payment_method: 'cash' | 'card' | 'transfer' | 'unpaid'
  is_settled: boolean
}

const paymentMethodLabel: Record<PaymentHistory['payment_method'], string> = {
  cash: '현금',
  card: '카드',
  transfer: '계좌이체',
  unpaid: '미수금',
}

const dummyHistories: Record<string, TreatmentHistory[]> = {
  '1': [
    {
      history_id: 'h1',
      date: '2026-05-10',
      service_name: '커트',
      before_photos: [
        'https://picsum.photos/800/800?random=10',
        'https://picsum.photos/800/800?random=11',
        'https://picsum.photos/800/800?random=12',
        'https://picsum.photos/800/800?random=13',
        'https://picsum.photos/800/800?random=14',
      ],
      after_photos: [
        'https://picsum.photos/800/800?random=15',
        'https://picsum.photos/800/800?random=16',
        'https://picsum.photos/800/800?random=17',
        'https://picsum.photos/800/800?random=18',
        'https://picsum.photos/800/800?random=19',
        'https://picsum.photos/800/800?random=20',
        'https://picsum.photos/800/800?random=21',
      ],
      memo: '5cm 단발 커트',
    },
    {
      history_id: 'h2',
      date: '2026-05-10',
      service_name: '염색',
      before_photos: [
        'https://picsum.photos/800/800?random=22',
        'https://picsum.photos/800/800?random=23',
      ],
      after_photos: [
        'https://picsum.photos/800/800?random=24',
        'https://picsum.photos/800/800?random=25',
        'https://picsum.photos/800/800?random=26',
      ],
      memo: '애쉬 브라운',
    },
    {
      history_id: 'h3',
      date: '2026-03-22',
      service_name: '파마',
      before_photos: [],
      after_photos: [
        'https://picsum.photos/800/800?random=27',
        'https://picsum.photos/800/800?random=28',
      ],
      memo: '웨이브 파마',
    },
  ],
  '3': [
    {
      history_id: 'h4',
      date: '2026-05-18',
      service_name: '커트',
      before_photos: [
        'https://picsum.photos/800/800?random=29',
        'https://picsum.photos/800/800?random=30',
        'https://picsum.photos/800/800?random=31',
      ],
      after_photos: [
        'https://picsum.photos/800/800?random=32',
        'https://picsum.photos/800/800?random=33',
        'https://picsum.photos/800/800?random=34',
        'https://picsum.photos/800/800?random=35',
      ],
    },
  ],
}

const dummyPaymentHistories: Record<string, PaymentHistory[]> = {
  '1': [
    {
      payment_id: 'p1',
      date: '2026-05-10',
      service_name: '커트',
      amount: 30000,
      paid_amount: 30000,
      payment_method: 'card',
      is_settled: true,
    },
    {
      payment_id: 'p2',
      date: '2026-04-15',
      service_name: '염색',
      amount: 80000,
      paid_amount: 80000,
      payment_method: 'cash',
      is_settled: true,
    },
    {
      payment_id: 'p3',
      date: '2026-03-22',
      service_name: '파마',
      amount: 100000,
      paid_amount: 100000,
      payment_method: 'card',
      is_settled: true,
    },
  ],
  '2': [
    {
      payment_id: 'p4',
      date: '2026-04-20',
      service_name: '커트',
      amount: 30000,
      paid_amount: 30000,
      payment_method: 'card',
      is_settled: true,
    },
    {
      payment_id: 'p5',
      date: '2026-03-10',
      service_name: '염색',
      amount: 80000,
      paid_amount: 0,
      payment_method: 'unpaid',
      is_settled: false,
    },
  ],
  '3': [
    {
      payment_id: 'p6',
      date: '2026-05-18',
      service_name: '커트',
      amount: 30000,
      paid_amount: 0,
      payment_method: 'unpaid',
      is_settled: false,
    },
    {
      payment_id: 'p7',
      date: '2026-04-01',
      service_name: '파마',
      amount: 100000,
      paid_amount: 100000,
      payment_method: 'transfer',
      is_settled: true,
    },
  ],
}

interface CustomerFormModalProps {
  isOpen: boolean
  onClose: () => void
  customer: Customer | null
  onSave: (
    data: Omit<
      Customer,
      | 'customer_id'
      | 'created_at'
      | 'visit_count'
      | 'no_show_count'
      | 'cancel_count'
      | 'unpaid_amount'
      | 'unpaid_count'
    >
  ) => void
}

type Tab = 'basic' | 'history' | 'payment'

const defaultForm = {
  name: '',
  phone: '',
  memo: '',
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

// 미수금 처리 모달
interface SettleModalProps {
  payment: PaymentHistory
  onClose: () => void
  onConfirm: (paymentId: string, amount: number) => void
}

function SettleModal({ payment, onClose, onConfirm }: SettleModalProps) {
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
          <button className={styles.cancelBtn} onClick={onClose}>
            취소
          </button>
          <button className={styles.saveBtn} onClick={handleConfirm}>
            처리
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
  onSave,
}: CustomerFormModalProps) {
  const [activeTab, setActiveTab] = useState<Tab>('basic')
  const [form, setForm] = useState(defaultForm)
  const [historyModalOpen, setHistoryModalOpen] = useState(false)
  const [selectedDate, setSelectedDate] = useState<string>('')
  const [settlingPayment, setSettlingPayment] = useState<PaymentHistory | null>(
    null
  )
  const [paymentHistories, setPaymentHistories] = useState<PaymentHistory[]>([])

  const histories = customer ? (dummyHistories[customer.customer_id] ?? []) : []

  const historiesByDate = histories.reduce<Record<string, TreatmentHistory[]>>(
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
        last_visited_at: customer.last_visited_at,
        is_blacklisted: customer.is_blacklisted,
        blacklist_reason: customer.blacklist_reason ?? '',
      })
      setPaymentHistories(dummyPaymentHistories[customer.customer_id] ?? [])
    } else {
      setForm(defaultForm)
      setPaymentHistories([])
    }
    setActiveTab('basic')
  }, [customer, isOpen])

  const handleDateClick = (date: string) => {
    if (historiesByDate[date]) {
      setSelectedDate(date)
      setHistoryModalOpen(true)
    }
  }

  const handleSettle = (paymentId: string, amount: number) => {
    setPaymentHistories((prev) =>
      prev.map((p) => {
        if (p.payment_id !== paymentId) return p
        const newPaidAmount = p.paid_amount + amount
        const isSettled = newPaidAmount >= p.amount
        return {
          ...p,
          paid_amount: newPaidAmount,
          is_settled: isSettled,
          payment_method: isSettled ? 'cash' : p.payment_method,
        }
      })
    )
    setSettlingPayment(null)
    // TODO: API 연동 시 PATCH /payments/:payment_id/settle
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
              {unpaidTotal > 0 && (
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
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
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
                <div className={styles.statItem}>
                  <span
                    className={`${styles.statValue} ${unpaidTotal > 0 ? styles.statUnpaid : ''}`}
                  >
                    {unpaidTotal > 0 ? formatPrice(unpaidTotal) : '없음'}
                  </span>
                  <span className={styles.statLabel}>미수금</span>
                </div>
              </div>
            )}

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
          </div>
        )}

        {/* 시술 히스토리 */}
        {activeTab === 'history' && (
          <div className={styles.historyWrap}>
            {histories.length === 0 ? (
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
                        {/* 부분 납부된 경우 */}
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
                        {/* 미수금 처리 버튼 */}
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
          </div>
        )}
      </Modal>

      <TreatmentHistoryModal
        isOpen={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        date={selectedDate}
        histories={historiesByDate[selectedDate] ?? []}
      />

      {/* 미수금 처리 모달 */}
      {settlingPayment && (
        <SettleModal
          payment={settlingPayment}
          onClose={() => setSettlingPayment(null)}
          onConfirm={handleSettle}
        />
      )}
    </>
  )
}
