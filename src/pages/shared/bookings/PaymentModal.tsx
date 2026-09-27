import { useState } from 'react'
import { MdClose } from 'react-icons/md'
import Modal from '../../../components/ui/modal/Modal.tsx'
import type { Booking, PaymentLineItem, PaymentMethod } from '../../../features/bookings/types.ts'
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
  onConfirm: (
    bookingId: string,
    data: { total_amount: number; payments: PaymentLineItem[]; note: string }
  ) => void
}

interface PaymentLine {
  id: string
  method: PaymentMethod
  amount: string
}

const paymentMethods: { value: PaymentMethod; label: string }[] = [
  { value: 'card', label: '카드' },
  { value: 'cash', label: '현금' },
  { value: 'transfer', label: '계좌이체' },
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
  const existingUnpaid = customerList.find((c) => c.customer_id === booking.customer_id)?.unpaid_amount ?? 0

  const [serviceCost, setServiceCost] = useState(String(booking.total_amount ?? 0))
  const [lines, setLines] = useState<PaymentLine[]>([])
  const [memo, setMemo] = useState(booking.note ?? '')

  const serviceCostNum = Number(serviceCost) || 0
  const existingPaid = booking.paid_amount ?? 0
  const linesTotal = lines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0)

  // 이 예약분으로 아직 내야 할 금액. 이번 결제가 모자라면 남은 만큼 신규 미수금으로,
  // 넘치면 그 초과분(overpay)만큼 고객의 기존 미수금을 깎아줌
  const oweForBooking = Math.max(serviceCostNum - existingPaid, 0)
  const remainingThisBooking = Math.max(oweForBooking - linesTotal, 0)
  const overpay = Math.max(linesTotal - oweForBooking, 0)
  const unpaidReduction = Math.min(overpay, existingUnpaid)
  const unpaidAfter = Math.max(existingUnpaid - unpaidReduction, 0) + remainingThisBooking

  const addLine = (method: PaymentMethod) => {
    if (lines.length >= MAX_LINES) {
      toast.warning(`결제 수단은 최대 ${MAX_LINES}개까지만 나눠 추가할 수 있어요`)
      return
    }
    const remainingBeforeThisLine = Math.max(oweForBooking - linesTotal, 0)
    setLines((prev) => [
      ...prev,
      { id: crypto.randomUUID(), method, amount: remainingBeforeThisLine > 0 ? String(remainingBeforeThisLine) : '' },
    ])
  }

  const removeLine = (id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id))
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
    onConfirm(booking.booking_id, {
      total_amount: serviceCostNum,
      payments,
      note: memo,
    })
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="결제 정보"
      size="lg"
      footer={
        <>
          <button className={styles.cancelBtn} onClick={onClose}>
            취소
          </button>
          <button className={styles.confirmBtn} onClick={handleConfirm}>
            결제 확인
          </button>
        </>
      }
    >
      <div className={styles.layout}>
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
              <span className={styles.infoLabel}>담당</span>
              <span className={styles.infoValue}>{booking.staff_name}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>미수금</span>
              <span className={styles.infoValue}>
                {existingUnpaid.toLocaleString()}원
                {remainingThisBooking > 0 && (
                  <span className={styles.unpaidDeltaDanger}>
                    {' '}+{remainingThisBooking.toLocaleString()}원 (총 {unpaidAfter.toLocaleString()}원)
                  </span>
                )}
                {unpaidReduction > 0 && (
                  <span className={styles.unpaidDeltaGood}>
                    {' '}-{unpaidReduction.toLocaleString()}원 (총 {unpaidAfter.toLocaleString()}원)
                  </span>
                )}
              </span>
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>서비스 비용</label>
            <div className={styles.inputUnitWrap}>
              <input
                className={styles.input}
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={formatDisplay(serviceCost)}
                onChange={(e) => setServiceCost(clampAmount(stripToDigits(e.target.value)))}
              />
              <span className={styles.inputUnit}>원</span>
            </div>
            <span className={styles.helper}>이 예약에만 적용돼요. 서비스 기본 가격은 바뀌지 않아요.</span>
          </div>

          <div className={`${styles.field} ${styles.memoField}`}>
            <label className={styles.label}>예약 메모</label>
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
                  className={`${styles.methodBtn} ${lines.length >= MAX_LINES ? styles.methodBtnDisabled : ''}`}
                  onClick={() => addLine(m.value)}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <span className={styles.helper}>카드/현금을 나눠 결제했으면 버튼을 여러 번 눌러 줄을 추가하세요.</span>
          </div>

          <div className={styles.lineBox}>
            {lines.length === 0 ? (
              <span className={styles.lineEmpty}>위에서 결제 방법을 눌러 추가하세요</span>
            ) : (
              lines.map((line) => (
                <div key={line.id} className={styles.lineRow}>
                  <span className={styles.lineMethod}>
                    {paymentMethods.find((m) => m.value === line.method)?.label}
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
                  <button
                    type="button"
                    className={styles.lineRemoveBtn}
                    onClick={() => removeLine(line.id)}
                  >
                    <MdClose size={14} />
                  </button>
                </div>
              ))
            )}
          </div>
          {lines.length > 0 && (
            <div className={styles.summaryBox}>
              {overpay > 0 && (
                <>
                  <div className={styles.summaryRow}>
                    <span className={styles.summaryLabel}>서비스 비용</span>
                    <span className={styles.summaryValue}>{oweForBooking.toLocaleString()}원</span>
                  </div>
                  <div className={styles.summaryRow}>
                    <span className={styles.summaryLabel}>미수금 차감</span>
                    <span className={styles.summaryValue}>{overpay.toLocaleString()}원</span>
                  </div>
                </>
              )}
              <div className={overpay > 0 ? styles.summaryRowTotal : styles.summaryRow}>
                <span className={styles.summaryLabel}>결제 금액</span>
                <span className={styles.summaryValue}>{linesTotal.toLocaleString()}원</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
