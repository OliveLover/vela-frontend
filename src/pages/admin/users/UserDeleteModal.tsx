import Modal from '../../../components/ui/modal/Modal.tsx'
import styles from './UserDeleteModal.module.css'

interface UserDeleteModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  count: number
  userName?: string
}

export default function UserDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  count,
  userName,
}: UserDeleteModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="사용자 삭제"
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
          {userName
            ? `'${userName}' 사용자를 삭제하시겠습니까?`
            : `선택한 ${count}명의 사용자를 삭제하시겠습니까?`}
        </p>
        <p className={styles.warning}>삭제된 사용자는 복구할 수 없습니다.</p>
      </div>
    </Modal>
  )
}
