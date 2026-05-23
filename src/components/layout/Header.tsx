import { useUIStore } from '../../store/uiStore.ts'
import { useAuthStore } from '../../store/authStore.ts'
import { IoNotificationsOutline } from 'react-icons/io5'
import { LuPin } from 'react-icons/lu'
import styles from './Header.module.css'
import { roleLabel } from '../../utils/roleLabel.ts'

function Header() {
  const { sidebarOpen } = useUIStore()
  const { user } = useAuthStore()

  return (
    <header
      className={styles.header}
      style={{ left: sidebarOpen ? '270px' : '64px' }}
    >
      <div className={styles.left} />
      <div className={styles.right}>
        <button className={styles.iconBtn}>
          <LuPin size={15} />
        </button>
        <button className={styles.iconBtn}>
          <IoNotificationsOutline size={16} />
          <span className={styles.badge} />
        </button>
        <div className={styles.avatar}>{user?.name?.charAt(0) ?? 'U'}</div>
        <div className={styles.userInfo}>
          <span className={styles.userName}>{user?.name ?? user?.email}</span>
          <span className={styles.userRole}>
            {roleLabel[user?.role ?? 'STAFF']}
          </span>
        </div>
      </div>
    </header>
  )
}

export default Header
