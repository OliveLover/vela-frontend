import { useState } from 'react'
import { useMaintenanceStatus } from '../../features/maintenance/api/useMaintenance.ts'
import MaintenancePage from '../../pages/public/MaintenancePage.tsx'
import { useAuthStore } from '../../store/authStore.ts'
import { useUIStore } from '../../store/uiStore.ts'
import Sidebar from './Sidebar.tsx'
import Header from './Header.tsx'
import MobileHeader from './MobileHeader.tsx'
import { ToastContainer } from './Toast.tsx'
import styles from './AppLayout.module.css'

interface AppLayoutProps {
  children: React.ReactNode
}

function AppLayout({ children }: AppLayoutProps) {
  const { sidebarOpen } = useUIStore()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const { user } = useAuthStore()
  const { data: maintenance } = useMaintenanceStatus()

  // 점검모드는 SUPER_ADMIN만 우회(끄러 들어와야 하니까) — /login, /admin/login은 이 레이아웃을
  // 안 쓰는 공개 라우트라 애초에 영향 안 받음
  if (maintenance?.enabled && user?.role !== 'SUPER_ADMIN') {
    return <MaintenancePage message={maintenance.message} />
  }

  return (
    <div className={styles.layout}>
      <Sidebar drawerOpen={drawerOpen} onDrawerChange={setDrawerOpen} />
      {/* 모바일 전용 헤더 */}
      <MobileHeader onMenuClick={() => setDrawerOpen(true)} />
      <div
        className={`${styles.main} ${sidebarOpen ? styles.mainOpen : styles.mainClosed}`}
      >
        <Header />
        <main className={styles.content}>{children}</main>
      </div>
      <ToastContainer />
    </div>
  )
}

export default AppLayout
