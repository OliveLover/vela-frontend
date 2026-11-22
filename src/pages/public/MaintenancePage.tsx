import { MdBuild } from 'react-icons/md'
import styles from './MaintenancePage.module.css'

interface MaintenancePageProps {
  message?: string
}

function MaintenancePage({ message }: MaintenancePageProps) {
  return (
    <div className={styles.container}>
      <MdBuild size={48} className={styles.icon} />
      <h1 className={styles.title}>서비스 점검 중입니다</h1>
      <p className={styles.message}>
        {message?.trim() || '더 나은 서비스를 위해 점검을 진행하고 있어요. 잠시 후 다시 이용해주세요.'}
      </p>
    </div>
  )
}

export default MaintenancePage
