import { useNavigate, useLocation } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { useAuthStore } from '../../store/authStore.ts'
import { useUIStore } from '../../store/uiStore.ts'
import { useThemeStore } from '../../store/themeStore.ts'
import { useAuth } from '../../hooks/useAuth.ts'
import type { Role } from '../../types/auth.ts'
import {
  MdDashboard,
  MdPeople,
  MdCalendarMonth,
  MdAttachMoney,
  MdSettings,
  MdStore,
  MdCardMembership,
  MdBarChart,
  MdBusiness,
  MdPerson,
  MdClose,
} from 'react-icons/md'
import { IoLogOutOutline } from 'react-icons/io5'
import { BsSun, BsMoonStars, BsLayoutSidebar } from 'react-icons/bs'
import styles from './Sidebar.module.css'
import { useState, useRef, useEffect, useCallback } from 'react'
import { roleLabel } from '../../utils/roleLabel.ts'

interface MenuItem {
  label: string
  icon: React.ReactNode
  path: string
  children?: { label: string; icon: React.ReactNode; path: string }[]
}

const menuByRole: Record<Role, MenuItem[]> = {
  SUPER_ADMIN: [
    { label: '대시보드', icon: <MdDashboard />, path: '/admin/dashboard' },
    { label: '플랜 관리', icon: <MdCardMembership />, path: '/admin/plans' },
    { label: '사용자 관리', icon: <MdPeople />, path: '/admin/users' },
    { label: '브랜드 관리', icon: <MdBusiness />, path: '/admin/brands' },
    {
      label: '구독 관리',
      icon: <MdCardMembership />,
      path: '/admin/subscriptions',
    },
    { label: '통계', icon: <MdBarChart />, path: '/admin/stats' },
  ],
  BRAND_OWNER: [
    { label: '대시보드', icon: <MdDashboard />, path: '/brand/dashboard' },
    { label: '예약', icon: <MdCalendarMonth />, path: '/shop/bookings' },
    { label: '고객 관리', icon: <MdPeople />, path: '/shop/customers' },
    { label: '서비스 관리', icon: <MdStore />, path: '/shop/services' },
    { label: '스태프 관리', icon: <MdPerson />, path: '/shop/staff' },
    { label: '매출', icon: <MdAttachMoney />, path: '/shop/revenues' },
    {
      label: '관리',
      icon: <MdSettings />,
      path: '#',
      children: [
        { label: '브랜드 관리', icon: <MdBusiness />, path: '/brand/settings' },
        { label: '매장 관리', icon: <MdStore />, path: '/brand/shops' },
        {
          label: '구독',
          icon: <MdCardMembership />,
          path: '/brand/subscriptions',
        },
      ],
    },
  ],
  MANAGER: [
    { label: '대시보드', icon: <MdDashboard />, path: '/shop/dashboard' },
    { label: '예약', icon: <MdCalendarMonth />, path: '/shop/bookings' },
    { label: '고객 관리', icon: <MdPeople />, path: '/shop/customers' },
    { label: '서비스 관리', icon: <MdStore />, path: '/shop/services' },
    { label: '스태프 관리', icon: <MdPerson />, path: '/shop/staff' },
    { label: '매출', icon: <MdAttachMoney />, path: '/shop/revenues' },
  ],
  STAFF: [
    { label: '대시보드', icon: <MdDashboard />, path: '/shop/dashboard' },
    { label: '예약', icon: <MdCalendarMonth />, path: '/shop/bookings' },
    { label: '고객 관리', icon: <MdPeople />, path: '/shop/customers' },
    { label: '매출', icon: <MdAttachMoney />, path: '/shop/revenues' },
  ],
}

interface FlyoutPortalProps {
  anchorRef: React.RefObject<HTMLButtonElement | null>
  children: React.ReactNode
  onClose: () => void
}

function FlyoutPortal({ anchorRef, children, onClose }: FlyoutPortalProps) {
  const [pos, setPos] = useState({ top: 0, left: 0 })

  useEffect(() => {
    if (!anchorRef.current) return
    const rect = anchorRef.current.getBoundingClientRect()
    setPos({ top: rect.top, left: rect.right + 4 })
  }, [anchorRef])

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (anchorRef.current && !anchorRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [anchorRef, onClose])

  return createPortal(
    <div
      className={styles.flyout}
      style={{ position: 'fixed', top: pos.top, left: pos.left }}
    >
      {children}
    </div>,
    document.body
  )
}

interface SidebarProps {
  drawerOpen: boolean
  onDrawerChange: (open: boolean) => void
}

function Sidebar({ drawerOpen, onDrawerChange }: SidebarProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuthStore()
  const { sidebarOpen, toggleSidebar, clearPinnedTabs } = useUIStore()
  const { theme, toggleTheme } = useThemeStore()
  const [openFlyout, setOpenFlyout] = useState<string | null>(null)
  const { signOut } = useAuth()

  const menuRefs = useRef<
    Record<string, React.RefObject<HTMLButtonElement | null>>
  >({})
  const menus = user ? menuByRole[user.role] : []

  menus.forEach((menu) => {
    if (!menuRefs.current[menu.path]) {
      menuRefs.current[menu.path] = { current: null }
    }
  })

  const closeFlyout = useCallback(() => setOpenFlyout(null), [])

  const handleSignOut = () => {
    clearPinnedTabs()
    signOut()
    navigate('/login')
  }

  const handleNavigate = (path: string) => {
    navigate(path)
    setOpenFlyout(null)
    onDrawerChange(false)
  }

  return (
    <>
      {/* 딤 오버레이 */}
      {drawerOpen && (
        <div className={styles.overlay} onClick={() => onDrawerChange(false)} />
      )}

      <aside
        className={`${styles.sidebar} ${sidebarOpen ? styles.open : styles.closed} ${drawerOpen ? styles.sidebarDrawerOpen : ''}`}
      >
        <div className={styles.logo}>
          <span
            className={`${styles.logoText} ${!sidebarOpen ? styles.logoTextHidden : ''}`}
          >
            VELA
          </span>
          {/* PC: 사이드바 토글 버튼 */}
          <button
            className={`${styles.toggleBtn} ${styles.desktopOnly}`}
            onClick={toggleSidebar}
          >
            <BsLayoutSidebar size={22} />
          </button>
          {/* 모바일: X 닫기 버튼 */}
          <button
            className={`${styles.toggleBtn} ${styles.mobileCloseBtn}`}
            onClick={() => onDrawerChange(false)}
          >
            <MdClose size={22} />
          </button>
        </div>
        <div className={styles.divider} />

        <nav className={styles.nav}>
          {menus.map((menu) => {
            const isActive = location.pathname === menu.path
            const hasChildren = !!menu.children?.length
            const isOpen = openFlyout === menu.path

            if (!menuRefs.current[menu.path]) {
              menuRefs.current[menu.path] = { current: null }
            }

            return (
              <div key={menu.path} className={styles.menuItem}>
                <button
                  ref={(el) => {
                    menuRefs.current[menu.path] = { current: el }
                  }}
                  className={`${styles.menuBtn} ${isActive || isOpen ? styles.active : ''}`}
                  onClick={() => {
                    if (hasChildren) {
                      setOpenFlyout(isOpen ? null : menu.path)
                    } else {
                      handleNavigate(menu.path)
                    }
                  }}
                >
                  <span className={styles.menuIcon}>{menu.icon}</span>
                  {sidebarOpen && (
                    <span className={styles.menuLabel}>{menu.label}</span>
                  )}
                  {sidebarOpen && hasChildren && (
                    <span
                      className={`${styles.arrow} ${isOpen ? styles.arrowOpen : ''}`}
                    >
                      ›
                    </span>
                  )}
                </button>

                {hasChildren && isOpen && (
                  <FlyoutPortal
                    anchorRef={menuRefs.current[menu.path]}
                    onClose={closeFlyout}
                  >
                    {menu.children!.map((child) => (
                      <button
                        key={child.path}
                        className={`${styles.flyoutItem} ${location.pathname === child.path ? styles.active : ''}`}
                        onClick={() => handleNavigate(child.path)}
                      >
                        <span className={styles.menuIcon}>{child.icon}</span>
                        <span>{child.label}</span>
                      </button>
                    ))}
                  </FlyoutPortal>
                )}
              </div>
            )
          })}
        </nav>

        <div className={styles.bottom}>
          <div className={styles.themeToggle}>
            {theme === 'dark' ? (
              <BsMoonStars className={styles.menuIcon} />
            ) : (
              <BsSun className={styles.menuIcon} />
            )}
            {sidebarOpen && (
              <span style={{ flex: 1 }}>
                {theme === 'dark' ? '다크 모드' : '라이트 모드'}
              </span>
            )}
            {sidebarOpen && (
              <button
                className={`${styles.toggle} ${theme === 'dark' ? styles.toggleOn : ''}`}
                onClick={toggleTheme}
              />
            )}
          </div>

          <div className={styles.userInfo} onClick={handleSignOut}>
            <div className={styles.avatar}>
              {user?.name?.charAt(0).toUpperCase() ?? 'U'}
            </div>
            {sidebarOpen && (
              <div className={styles.userDetail}>
                <span className={styles.userName}>
                  {user?.name ?? user?.email}
                </span>
                <span className={styles.userRole}>
                  {roleLabel[user?.role ?? 'STAFF']}
                </span>
              </div>
            )}
            {sidebarOpen && (
              <IoLogOutOutline
                className={styles.logoutIcon}
                style={{ marginLeft: 'auto' }}
              />
            )}
          </div>
        </div>
      </aside>
    </>
  )
}

export default Sidebar
