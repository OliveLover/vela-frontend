import Modal from '../../../components/ui/modal/Modal.tsx'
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
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="직원 삭제"
      size="sm"
      footer={
        <>
          <button className={styles.cancelBtn} onClick={onClose}>
            취소
          </button>
          <button className={styles.confirmBtn} onClick={onConfirm}>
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
      </div>
    </Modal>
  )
}
