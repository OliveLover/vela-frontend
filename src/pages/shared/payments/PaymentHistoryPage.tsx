import AdminPageHeader from '../../../components/admin/AdminPageHeader.tsx'
import styles from './PaymentPlaceholder.module.css'

export default function PaymentHistoryPage() {
  return (
    <div className={styles.page}>
      <AdminPageHeader title="결제 이력" subtitle="준비 중인 화면입니다" />
      <div className={styles.placeholder}>곧 만나보실 수 있어요.</div>
    </div>
  )
}
