import Modal from '../../../components/ui/modal/Modal.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import type { PaymentHistoryRow } from './PaymentHistoryPage.tsx'
import styles from './PaymentReceiptModal.module.css'

interface PaymentReceiptModalProps {
  isOpen: boolean
  onClose: () => void
  row: PaymentHistoryRow | null
}

const kindLabel: Record<PaymentHistoryRow['kind'], string> = {
  booking: '예약',
  membership: '회원권 구매',
  subscription: '정기구독 구매',
}

// 수납 이력은 지난 기록을 "확인"만 하는 영수증이라 수정 기능 없음(조정은 각 도메인 화면에서)
export default function PaymentReceiptModal({ isOpen, onClose, row }: PaymentReceiptModalProps) {
  if (!row) return null

  const lines: { label: string; amount: number }[] = [
    { label: '카드', amount: row.card },
    { label: '현금', amount: row.cash },
    { label: '계좌이체', amount: row.transfer },
    { label: '선결제 차감', amount: row.credit },
    { label: '회원권 차감', amount: row.membershipAmount },
    { label: '구독 차감', amount: row.subscriptionAmount },
  ].filter((l) => l.amount > 0)

  const total = row.card + row.cash + row.transfer + row.credit + row.membershipAmount + row.subscriptionAmount

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="수납 영수증" size="sm" footer={
      <button className={styles.closeBtn} onClick={onClose}>닫기</button>
    }>
      <div className={styles.receipt}>
        <div className={styles.infoBox}>
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>고객</span>
            <span className={styles.infoValue}>{row.customerName}</span>
          </div>
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>전화번호</span>
            <span className={styles.infoValue}>{row.customerPhone}</span>
          </div>
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>구분</span>
            <StatusBadge label={kindLabel[row.kind]} variant={row.kind === 'booking' ? 'info' : 'teal'} />
          </div>
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>항목</span>
            <span className={styles.infoValue}>{row.itemName}</span>
          </div>
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>일시</span>
            <span className={styles.infoValue}>{row.timeLabel}</span>
          </div>
          {row.staffName && (
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>담당직원</span>
              <span className={styles.infoValue}>{row.staffName}</span>
            </div>
          )}
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>상태</span>
            <StatusBadge label={row.statusLabel} variant={row.statusVariant} />
          </div>
        </div>

        <hr className={styles.divider} />

        <div className={styles.lineList}>
          {lines.length === 0 ? (
            <div className={styles.lineRow}>
              <span className={styles.lineLabel}>결제 내역 없음</span>
            </div>
          ) : (
            lines.map((l) => (
              <div key={l.label} className={styles.lineRow}>
                <span className={styles.lineLabel}>{l.label}</span>
                <span className={styles.lineValue}>{l.amount.toLocaleString()}원</span>
              </div>
            ))
          )}
          {row.discount > 0 && (
            <div className={styles.lineRow}>
              <span className={styles.lineLabel}>할인</span>
              <span className={styles.lineValueMinus}>-{row.discount.toLocaleString()}원</span>
            </div>
          )}
        </div>

        <hr className={styles.divider} />

        <div className={styles.totalRow}>
          <span>합계</span>
          <span>{total.toLocaleString()}원</span>
        </div>

        {row.kind === 'booking' && row.note && (
          <div className={styles.memoBox}>
            <div className={styles.memoLabel}>예약 메모</div>
            <div className={styles.memoText}>{row.note}</div>
          </div>
        )}
      </div>
    </Modal>
  )
}
