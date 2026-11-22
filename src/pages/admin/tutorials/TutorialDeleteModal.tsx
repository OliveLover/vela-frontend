import Modal from '../../../components/ui/modal/Modal.tsx'
import styles from './TutorialDeleteModal.module.css'

interface TutorialDeleteModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  count: number
  routePath?: string
}

export default function TutorialDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  count,
  routePath,
}: TutorialDeleteModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="가이드 투어 삭제"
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
          {routePath
            ? `'${routePath}' 가이드 투어를 삭제하시겠습니까?`
            : `선택한 ${count}개의 가이드 투어를 삭제하시겠습니까?`}
        </p>
        <p className={styles.warning}>삭제된 가이드 투어는 복구할 수 없습니다.</p>
      </div>
    </Modal>
  )
}
