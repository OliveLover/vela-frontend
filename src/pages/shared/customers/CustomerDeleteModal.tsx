import Modal from '../../../components/ui/modal/Modal.tsx'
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
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="고객 삭제"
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
          {customerName
            ? `'${customerName}' 고객을 삭제하시겠습니까?`
            : `선택한 ${count}명의 고객을 삭제하시겠습니까?`}
        </p>
        <p className={styles.warning}>
          삭제된 고객 데이터는 복구할 수 없습니다.
        </p>
      </div>
    </Modal>
  )
}
