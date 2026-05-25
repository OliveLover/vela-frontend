import Modal from '../../../components/ui/Modal.tsx'
import styles from './BrandDeleteModal.module.css'

interface BrandDeleteModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  count: number
  brandName?: string
}

export default function BrandDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  count,
  brandName,
}: BrandDeleteModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="브랜드 삭제"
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
          {brandName
            ? `'${brandName}' 브랜드를 삭제하시겠습니까?`
            : `선택한 ${count}개의 브랜드를 삭제하시겠습니까?`}
        </p>
        <p className={styles.warning}>
          삭제된 브랜드와 하위 매장 데이터는 복구할 수 없습니다.
        </p>
      </div>
    </Modal>
  )
}
