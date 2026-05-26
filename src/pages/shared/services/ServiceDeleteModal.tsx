import Modal from '../../../components/ui/modal/Modal.tsx'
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
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="서비스 삭제"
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
          {serviceName
            ? `'${serviceName}' 서비스를 삭제하시겠습니까?`
            : `선택한 ${count}개의 서비스를 삭제하시겠습니까?`}
        </p>
        <p className={styles.warning}>삭제된 서비스는 복구할 수 없습니다.</p>
      </div>
    </Modal>
  )
}
