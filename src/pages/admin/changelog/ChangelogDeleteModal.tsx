import Modal from '../../../components/ui/modal/Modal.tsx'
import styles from './ChangelogDeleteModal.module.css'

interface ChangelogDeleteModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  count: number
  entryTitle?: string
}

export default function ChangelogDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  count,
  entryTitle,
}: ChangelogDeleteModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="공지사항 삭제"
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
          {entryTitle
            ? `'${entryTitle}' 공지를 삭제하시겠습니까?`
            : `선택한 ${count}개의 공지를 삭제하시겠습니까?`}
        </p>
        <p className={styles.warning}>삭제된 공지사항은 복구할 수 없습니다.</p>
      </div>
    </Modal>
  )
}
