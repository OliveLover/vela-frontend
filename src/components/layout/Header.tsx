import { useNavigate, useLocation } from 'react-router-dom'
import { useUIStore } from '../../store/uiStore.ts'
import { useAuthStore } from '../../store/authStore.ts'
import { toast } from '../../store/toastStore.ts'
import { IoNotificationsOutline } from 'react-icons/io5'
import { RiPushpin2Fill, RiPushpinLine } from 'react-icons/ri'
import styles from './Header.module.css'
import { roleLabel } from '../../utils/roleLabel.ts'

// path → 레이블 매핑 (Sidebar menuByRole 기준)
const routeLabels: Record<string, string> = {
  '/admin/dashboard': '대시보드',
  '/admin/plans': '플랜 관리',
  '/admin/users': '사용자 관리',
  '/admin/brands': '브랜드 관리',
  '/admin/subscriptions': '구독 관리',
  '/admin/stats': '통계',
  '/brand/dashboard': '대시보드',
  '/shop/bookings': '예약',
  '/shop/customers': '고객 관리',
  '/shop/services': '서비스 관리',
  '/shop/staff': '스태프 관리',
  '/shop/revenues': '매출',
  '/brand/settings': '브랜드 관리',
  '/brand/shops': '매장 관리',
  '/brand/subscriptions': '구독',
  '/shop/dashboard': '대시보드',
}

function Header() {
  const navigate = useNavigate()
  const location = useLocation()
  const { sidebarOpen, pinnedTabs, pinTab, unpinTab } = useUIStore()
  const { user } = useAuthStore()

  const currentPath = location.pathname
  const isPinned = pinnedTabs.some((t) => t.path === currentPath)

  const handlePinToggle = () => {
    if (isPinned) {
      unpinTab(currentPath)
      toast.info('페이지 고정이 해제됐어요')
    } else {
      if (pinnedTabs.length >= 5) {
        toast.warning(
          '최대 5개까지 고정할 수 있어요. 고정된 탭을 먼저 해제해 주세요.'
        )
        return
      }
      const label = routeLabels[currentPath] ?? currentPath
      pinTab({ path: currentPath, label })
      toast.success(`'${label}' 페이지가 고정됐어요`)
    }
  }

  return (
    <header
      className={styles.header}
      style={{ left: sidebarOpen ? '270px' : '64px' }}
    >
      {/* 핀된 탭 목록 */}
      <div className={styles.left}>
        {pinnedTabs.map((tab) => (
          <button
            key={tab.path}
            className={`${styles.tab} ${tab.path === currentPath ? styles.tabActive : styles.tabInactive}`}
            onClick={() => navigate(tab.path)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className={styles.right}>
        {/* 핀 버튼 */}
        <button
          className={`${styles.iconBtn} ${isPinned ? styles.iconBtnPinned : ''}`}
          onClick={handlePinToggle}
          title={isPinned ? '고정 해제' : '현재 페이지 고정'}
        >
          {isPinned ? (
            <RiPushpin2Fill size={15} />
          ) : (
            <RiPushpinLine size={15} />
          )}
        </button>

        {/* 알림 */}
        <button className={styles.iconBtn}>
          <IoNotificationsOutline size={16} />
          <span className={styles.badge} />
        </button>

        {/* 유저 */}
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
