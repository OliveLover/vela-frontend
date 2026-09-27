import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import DeleteConfirmInput from '../../../components/ui/deleteConfirmInput/DeleteConfirmInput.tsx'
import styles from './StaffDeleteModal.module.css'

interface StaffDeleteModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  staffName?: string
}

export default function StaffDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  staffName,
}: StaffDeleteModalProps) {
  const [confirmText, setConfirmText] = useState('')
  const expected = staffName ?? '삭제'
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
      title="직원 삭제"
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
          {staffName ? `'${staffName}' 직원을 삭제하시겠습니까?` : '이 직원을 삭제하시겠습니까?'}
        </p>
        <p className={styles.warning}>삭제된 직원 데이터는 복구할 수 없습니다.</p>
        <DeleteConfirmInput expected={expected} value={confirmText} onChange={setConfirmText} />
      </div>
    </Modal>
  )
}
