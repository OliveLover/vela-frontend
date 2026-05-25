import Modal from '../../../components/ui/modal/Modal.tsx'
import styles from './ShopDeleteModal.module.css'

interface ShopDeleteModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  count: number
  shopName?: string
}

export default function ShopDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  count,
  shopName,
}: ShopDeleteModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="매장 삭제"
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
          {shopName
            ? `'${shopName}' 매장 삭제하시겠습니까?`
            : `선택한 ${count}개의 매장을 삭제하시겠습니까?`}
        </p>
        <p className={styles.warning}>
          삭제된 매장 데이터는 복구할 수 없습니다.
        </p>
      </div>
    </Modal>
  )
}
