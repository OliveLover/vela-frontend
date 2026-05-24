import { useUIStore } from '../../store/uiStore.ts'
import Sidebar from './Sidebar.tsx'
import Header from './Header.tsx'
import { ToastContainer } from './Toast.tsx'
import styles from './AppLayout.module.css'

interface AppLayoutProps {
  children: React.ReactNode
}

function AppLayout({ children }: AppLayoutProps) {
  const { sidebarOpen } = useUIStore()

  return (
    <div className={styles.layout}>
      <Sidebar />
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
