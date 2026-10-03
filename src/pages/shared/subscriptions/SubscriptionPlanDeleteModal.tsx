import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import DeleteConfirmInput from '../../../components/ui/deleteConfirmInput/DeleteConfirmInput.tsx'
import styles from './SubscriptionPlanDeleteModal.module.css'

interface SubscriptionPlanDeleteModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  count: number
  planName?: string
}

export default function SubscriptionPlanDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  count,
  planName,
}: SubscriptionPlanDeleteModalProps) {
  const [confirmText, setConfirmText] = useState('')
  const expected = planName ?? '삭제'
  const isMatched = confirmText.trim() === expected

  const handleClose = () => {
    setConfirmText('')
    onClose()
  }
  const handleConfirm = () => {
    setConfirmText('')
    onConfirm()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="구독 상품 삭제"
      size="sm"
      footer={
        <>
          <button className={styles.cancelBtn} onClick={handleClose}>
            취소
          </button>
          <button className={styles.confirmBtn} onClick={handleConfirm} disabled={!isMatched}>
            삭제
          </button>
        </>
      }
    >
      <div className={styles.content}>
        <p className={styles.message}>
          {planName
            ? `'${planName}' 구독 상품을 삭제하시겠습니까?`
            : `선택한 ${count}개의 구독 상품을 삭제하시겠습니까?`}
        </p>
        <p className={styles.warning}>이미 판매된 구독은 영향받지 않지만, 삭제된 상품은 복구할 수 없습니다.</p>
        <DeleteConfirmInput expected={expected} value={confirmText} onChange={setConfirmText} />
      </div>
    </Modal>
  )
}
