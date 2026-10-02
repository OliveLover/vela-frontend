import { useState } from 'react'
import {
  MdAccountBalance,
  MdAccountBalanceWallet,
  MdAttachMoney,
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
import { useAuthStore } from '../../../store/authStore.ts'
import { toast } from '../../../store/toastStore.ts'
import styles from './PaymentModal.module.css'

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
}: PaymentModalProps) {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const { data: customerList = [] } = useCustomers(userId)
  const customerInfo = customerList.find((c) => c.customer_id === booking.customer_id)
  const existingUnpaid = customerInfo?.unpaid_amount ?? 0
  const existingCredit = customerInfo?.credit_amount ?? 0

  const { data: historyData } = usePaymentHistory(isOpen ? booking.booking_id : undefined)
  const savedHistory = historyData ?? []
  const historyLoaded = historyData !== undefined
  // 저장된 내역의 수정/삭제는 '결제 확인'을 눌러야 서버에 반영되도록 로컬에만 들고 있음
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
  const [confirmDeletePayment, setConfirmDeletePayment] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')

  // 결제 확인을 한 번이라도 거친 예약(완납이든 미수금이든)은 실수로 바뀌지 않게 잠그고,
  // '수정 잠금 해제'를 눌러야 고칠 수 있음 — 완납만 잠그면 미수금 예약은 바로 열려서 UI가 일관되지 않았음
  const isComplete = booking.status === 'paid' || booking.status === 'unpaid'
  const locked = isComplete && !unlocked
  // 저장된 결제 줄이 있으면 당연히 되돌릴 수 있고, 줄이 하나도 없어도 0원으로 '결제 확인'만
  // 눌러서 미수금 상태가 된 예약은(booking_payments엔 아무것도 없음) 이걸로만 예약 상태로 되돌릴 수 있음
  const canResetPayment = savedHistory.length > 0 || (booking.status === 'unpaid' && booking.paid_amount === 0)

  const discountNum = Number(discount) || 0
  const serviceCostNum = Math.max(originalCost - discountNum, 0)
  // 이미 저장된 결제 내역 합계(서버 최신값). 내역을 못 불러왔을 땐 예약에 담긴 값을 사용
  const existingPaid = historyLoaded ? history.reduce((sum, h) => sum + h.amount, 0) : (booking.paid_amount ?? 0)
  const totalLineCount = history.length + lines.length
  const linesTotal = lines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0)

  // 이 예약분에 실제로(카드/현금/계좌이체로) 들어온 돈 전부(기존 내역 수정분 + 새로 추가한 줄).
  // 선결제 잔액 사용분은 별도(아래 appliedCreditNum)
  const totalPaidForBooking = existingPaid + linesTotal
  const remainingBeforeCredit = Math.max(serviceCostNum - totalPaidForBooking, 0)
  const maxApplicableCredit = Math.min(existingCredit, remainingBeforeCredit)
  const appliedCreditNum = Math.min(Number(applyCredit) || 0, maxApplicableCredit)
  const effectiveCovered = totalPaidForBooking + appliedCreditNum
  // 실결제가 서비스 비용을 넘는 초과분은 결제 확인 시 고객 선결제 잔액으로 적립됨(서버와 동일 규칙)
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
  // 입력으로 직원이 명시적으로 해야 함 — 이건 표시만 합친 것)
  const netBefore = existingCredit - existingUnpaid
  const netBeforeLabel = netBefore > 0 ? '선결제 잔액' : '미수금'
  const netBeforeAmount = Math.abs(netBefore)
  const creditAfter = existingCredit - appliedCreditNum + newCreditFromExcess
  const netAfter = creditAfter - unpaidAfter
  const netAfterLabel = netAfter > 0 ? '선결제 잔액' : '미수금'
  const netAfterAmount = Math.abs(netAfter)
  const netDelta = netAfter - netBefore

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
    if (maxApplicableCredit <= 0) return
    setCreditLineAdded(true)
    setApplyCredit(String(maxApplicableCredit))
  }

  const removeCreditLine = () => {
    setCreditLineAdded(false)
    setApplyCredit('0')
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
      note: memo,
      reset_confirmation: false,
      apply_credit_amount: appliedCreditNum,
    })
  }

  // 결제 전체 삭제: 이 예약의 결제 내역/할인/메모를 모두 지우고 예약 상태로 되돌림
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
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="결제 정보"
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
              <button className={styles.confirmBtn} onClick={() => setUnlocked(true)}>
                수정 잠금 해제
              </button>
            ) : (
              <>
                <button className={styles.cancelBtn} onClick={onClose}>
                  취소
                </button>
                <button className={styles.confirmBtn} onClick={handleConfirm}>
                  결제 확인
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
            <strong>{booking.customer_name}</strong>님의 결제 내역을 삭제하시겠습니까?
            <br />
            {savedHistory.length > 0
              ? `저장된 결제 ${savedHistory.length}건과 할인, 결제 메모가 모두 지워지고 예약 상태로 돌아갑니다.`
              : '결제 확인 처리와 할인, 결제 메모가 모두 지워지고 예약 상태로 돌아갑니다.'}
            <br />삭제된 결제 내역은 복구할 수 없습니다.
          </p>
          <DeleteConfirmInput expected="삭제" value={deleteConfirmText} onChange={setDeleteConfirmText} />
        </div>
      ) : (
      <>
      {isComplete && (
        <div className={styles.lockBanner}>
          <span>
            {locked ? '결제 확인을 마친 예약이라 수정이 잠겨 있어요' : '수정 잠금이 해제됐어요'}
          </span>
        </div>
      )}
      <fieldset className={styles.layout} disabled={locked}>
        <div className={styles.form}>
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
              <span className={styles.infoLabel}>시술자</span>
              <span className={styles.infoValue}>{booking.staff_name}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>{netBeforeLabel}</span>
              <span className={styles.infoValue}>
                {netBeforeAmount.toLocaleString()}원
                {!locked && netDelta !== 0 && (totalLineCount > 0 || appliedCreditNum > 0) && (
                  <span className={netDelta > 0 ? styles.unpaidDeltaGood : styles.unpaidDeltaDanger}>
                    {' '}→ {netAfterLabel} {netAfterAmount.toLocaleString()}원
                  </span>
                )}
              </span>
            </div>
          </div>

          {!locked && newCreditFromExcess > 0 && (
            <p className={styles.helper}>
              서비스 비용보다 {newCreditFromExcess.toLocaleString()}원 더 받아서, 결제 확인 시 선결제 잔액으로 적립됩니다.
            </p>
          )}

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

          <div className={`${styles.field} ${styles.memoField}`}>
            <label className={styles.label}>메모</label>
            <textarea
              className={`${styles.textarea} ${styles.memoTextarea}`}
              placeholder="결제 관련 메모 (선택)"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
            />
          </div>
        </div>

        <div className={styles.lineList}>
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
              {existingCredit > 0 && (
                <button
                  type="button"
                  className={`${styles.methodBtn} ${(creditLineAdded || maxApplicableCredit <= 0) ? styles.methodBtnDisabled : ''}`}
                  onClick={addCreditLine}
                >
                  <MdAccountBalanceWallet size={15} />
                  선결제 차감
                </button>
              )}
            </div>
            <span className={styles.helper}>카드/현금을 나눠 결제했으면 버튼을 여러 번 눌러 줄을 추가하세요.</span>
          </div>

          <div className={styles.lineBox}>
            {history.length === 0 && lines.length === 0 && !creditLineAdded && (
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
            {(totalLineCount > 0 || appliedCreditNum > 0) && (
              <div className={styles.summaryRowTotal}>
                <span className={styles.summaryLabel}>결제 금액</span>
                <span className={styles.summaryValue}>{effectiveCovered.toLocaleString()}원</span>
              </div>
            )}
          </div>
        </div>
      </fieldset>
      </>
      )}
    </Modal>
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

// 이미 저장된 결제 내역 한 줄 — 수정/삭제는 부모 상태에만 반영되고 '결제 확인' 때 한꺼번에 저장됨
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
