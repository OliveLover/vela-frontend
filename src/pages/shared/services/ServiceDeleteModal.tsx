import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import DeleteConfirmInput from '../../../components/ui/deleteConfirmInput/DeleteConfirmInput.tsx'
import styles from './ServiceDeleteModal.module.css'

interface ServiceDeleteModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  count: number
  serviceName?: string
}

export default function ServiceDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  count,
  serviceName,
}: ServiceDeleteModalProps) {
  const [confirmText, setConfirmText] = useState('')
  const expected = serviceName ?? '삭제'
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
      title="서비스 삭제"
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
          {serviceName
            ? `'${serviceName}' 서비스를 삭제하시겠습니까?`
            : `선택한 ${count}개의 서비스를 삭제하시겠습니까?`}
        </p>
        <p className={styles.warning}>삭제된 서비스는 복구할 수 없습니다.</p>
        <DeleteConfirmInput expected={expected} value={confirmText} onChange={setConfirmText} />
      </div>
    </Modal>
  )
}
