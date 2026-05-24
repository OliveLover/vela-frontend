import { useState } from 'react'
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
