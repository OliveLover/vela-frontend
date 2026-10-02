import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import DeleteConfirmInput from '../../../components/ui/deleteConfirmInput/DeleteConfirmInput.tsx'
import styles from './MembershipPlanDeleteModal.module.css'

interface MembershipPlanDeleteModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  count: number
  planName?: string
}

export default function MembershipPlanDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  count,
  planName,
}: MembershipPlanDeleteModalProps) {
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
      title="회원권 상품 삭제"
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
            ? `'${planName}' 회원권 상품을 삭제하시겠습니까?`
            : `선택한 ${count}개의 회원권 상품을 삭제하시겠습니까?`}
        </p>
        <p className={styles.warning}>이미 판매된 회원권은 영향받지 않지만, 삭제된 상품은 복구할 수 없습니다.</p>
        <DeleteConfirmInput expected={expected} value={confirmText} onChange={setConfirmText} />
      </div>
    </Modal>
  )
}
