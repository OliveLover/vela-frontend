import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import type { Booking } from '../../../features/bookings/types.ts'
import styles from './PaymentModal.module.css'

interface PaymentModalProps {
  isOpen: boolean
  onClose: () => void
  booking: Booking
  onConfirm: (
    bookingId: string,
    data: {
      amount: number
      paid_amount: number
      payment_method: 'cash' | 'card' | 'transfer' | 'unpaid'
    }
  ) => void
}

const paymentMethods = [
  { value: 'card', label: '카드' },
  { value: 'cash', label: '현금' },
  { value: 'transfer', label: '계좌이체' },
  { value: 'unpaid', label: '미수금' },
]

export default function PaymentModal({
  isOpen,
  onClose,
  booking,
  onConfirm,
}: PaymentModalProps) {
  const [amount, setAmount] = useState(String(booking.total_amount ?? ''))
  const [paymentMethod, setPaymentMethod] = useState<
    'cash' | 'card' | 'transfer' | 'unpaid'
  >('card')

  const handleConfirm = () => {
    const amountNum = Number(amount)
    const paidAmount = paymentMethod === 'unpaid' ? 0 : amountNum
    onConfirm(booking.booking_id, {
      amount: amountNum,
      paid_amount: paidAmount,
      payment_method: paymentMethod,
    })
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="결제 처리"
      size="sm"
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
        </div>

        <div className={styles.field}>
          <label className={styles.label}>결제 금액</label>
          <input
            className={styles.input}
            type="number"
            placeholder="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label}>결제 방법</label>
          <div className={styles.methodGrid}>
            {paymentMethods.map((m) => (
              <button
                key={m.value}
                className={`${styles.methodBtn} ${paymentMethod === m.value ? styles.methodBtnActive : ''}`}
                onClick={() =>
                  setPaymentMethod(m.value as typeof paymentMethod)
                }
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  )
}
