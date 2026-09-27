import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import DeleteConfirmInput from '../../../components/ui/deleteConfirmInput/DeleteConfirmInput.tsx'
import styles from './CustomerDeleteModal.module.css'

interface CustomerDeleteModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  count: number
  customerName?: string
}

export default function CustomerDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  count,
  customerName,
}: CustomerDeleteModalProps) {
  const [confirmText, setConfirmText] = useState('')
  const expected = customerName ?? '삭제'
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
      title="고객 삭제"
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
          {customerName
            ? `'${customerName}' 고객을 삭제하시겠습니까?`
            : `선택한 ${count}명의 고객을 삭제하시겠습니까?`}
        </p>
        <p className={styles.warning}>
          삭제된 고객 데이터는 복구할 수 없습니다.
        </p>
        <DeleteConfirmInput expected={expected} value={confirmText} onChange={setConfirmText} />
      </div>
    </Modal>
  )
}
