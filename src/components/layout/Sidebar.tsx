import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BsLayoutSidebar, BsMoonStars, BsSun } from 'react-icons/bs'
import { IoLogOutOutline } from 'react-icons/io5'
import {
  MdAutorenew,
  MdBarChart,
  MdCalendarMonth,
  MdCardMembership,
  MdClose,
  MdDashboard,
  MdFactCheck,
  MdLoyalty,
  MdPeople,
  MdPerson,
  MdPointOfSale,
  MdReceiptLong,
  MdSettings,
  MdStore,
} from 'react-icons/md'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.ts'
import { getActiveShop, useAuthStore } from '../../store/authStore.ts'
import { useThemeStore } from '../../store/themeStore.ts'
import { useUIStore } from '../../store/uiStore.ts'
import { roleLabel } from '../../utils/roleLabel.ts'
import styles from './Sidebar.module.css'

interface MenuItem {
  label: string
  icon: React.ReactNode
  path: string
  children?: { label: string; icon: React.ReactNode; path: string }[]
}

type MenuRole = 'SUPER_ADMIN' | 'ADMIN' | 'OWNER' | 'MANAGER' | 'STAFF'

const menuByRole: Record<MenuRole, MenuItem[]> = {
  SUPER_ADMIN: [
    { label: '대시보드', icon: <MdDashboard />, path: '/admin/dashboard' },
    { label: '플랜 관리', icon: <MdCardMembership />, path: '/admin/plans' },
    { label: '사용자 관리', icon: <MdPeople />, path: '/admin/users' },
    { label: '매장 관리', icon: <MdStore />, path: '/admin/shops' },
    { label: '구독 관리', icon: <MdCardMembership />, path: '/admin/subscriptions' },
    { label: '통계', icon: <MdBarChart />, path: '/admin/stats' },
  ],
  ADMIN: [
    { label: '대시보드', icon: <MdDashboard />, path: '/admin/dashboard' },
    { label: '플랜 관리', icon: <MdCardMembership />, path: '/admin/plans' },
    { label: '사용자 관리', icon: <MdPeople />, path: '/admin/users' },
    { label: '매장 관리', icon: <MdStore />, path: '/admin/shops' },
    { label: '구독 관리', icon: <MdCardMembership />, path: '/admin/subscriptions' },
    { label: '통계', icon: <MdBarChart />, path: '/admin/stats' },
  ],
  OWNER: [
    { label: '대시보드', icon: <MdDashboard />, path: '/owner/dashboard' },
    {
      label: '예약',
      icon: <MdCalendarMonth />,
      path: '#owner-booking',
      children: [
        { label: '예약 관리', icon: <MdCalendarMonth />, path: '/owner/bookings' },
        { label: '예약 이력', icon: <MdFactCheck />, path: '/owner/bookings/history' },
      ],
    },
    { label: '고객 관리', icon: <MdPeople />, path: '/owner/customers' },
    { label: '서비스 관리', icon: <MdStore />, path: '/owner/services' },
    {
      label: '회원권',
      icon: <MdLoyalty />,
      path: '#owner-membership',
      children: [
        { label: '회원권 관리', icon: <MdLoyalty />, path: '/owner/memberships' },
        { label: '회원권 이력', icon: <MdFactCheck />, path: '/owner/memberships/overview' },
      ],
    },
    {
      label: '정기구독',
      icon: <MdAutorenew />,
      path: '#owner-subscription',
      children: [
        { label: '정기구독 관리', icon: <MdAutorenew />, path: '/owner/subscription-plans' },
        { label: '정기구독 이력', icon: <MdFactCheck />, path: '/owner/subscriptions/overview' },
      ],
    },
    {
      label: '수납',
      icon: <MdPointOfSale />,
      path: '#owner-payment',
      children: [
        { label: '수납 처리', icon: <MdPointOfSale />, path: '/owner/payments/checkout' },
        { label: '수납 이력', icon: <MdReceiptLong />, path: '/owner/payments/history' },
      ],
    },
    { label: '직원 관리', icon: <MdPerson />, path: '/owner/staff' },
    { label: '통계', icon: <MdBarChart />, path: '/owner/stats' },
    {
      label: '관리',
      icon: <MdSettings />,
      path: '#owner-settings',
      children: [
        { label: '매장 설정', icon: <MdStore />, path: '/owner/settings' },
        { label: '구독', icon: <MdCardMembership />, path: '/owner/subscription' },
        { label: '마이페이지', icon: <MdPerson />, path: '/owner/my-page' },
      ],
    },
  ],
  MANAGER: [
    { label: '대시보드', icon: <MdDashboard />, path: '/shop/dashboard' },
    {
      label: '예약',
      icon: <MdCalendarMonth />,
      path: '#shop-booking',
      children: [
        { label: '예약 관리', icon: <MdCalendarMonth />, path: '/shop/bookings' },
        { label: '예약 이력', icon: <MdFactCheck />, path: '/shop/bookings/history' },
      ],
    },
    { label: '고객 관리', icon: <MdPeople />, path: '/shop/customers' },
    { label: '서비스 관리', icon: <MdStore />, path: '/shop/services' },
    {
      label: '회원권',
      icon: <MdLoyalty />,
      path: '#shop-membership',
      children: [
        { label: '회원권 관리', icon: <MdLoyalty />, path: '/shop/memberships' },
        { label: '회원권 이력', icon: <MdFactCheck />, path: '/shop/memberships/overview' },
      ],
    },
    {
      label: '정기구독',
      icon: <MdAutorenew />,
      path: '#shop-subscription',
      children: [
        { label: '정기구독 관리', icon: <MdAutorenew />, path: '/shop/subscription-plans' },
        { label: '정기구독 이력', icon: <MdFactCheck />, path: '/shop/subscriptions/overview' },
      ],
    },
    {
      label: '수납',
      icon: <MdPointOfSale />,
      path: '#shop-payment',
      children: [
        { label: '수납 처리', icon: <MdPointOfSale />, path: '/shop/payments/checkout' },
        { label: '수납 이력', icon: <MdReceiptLong />, path: '/shop/payments/history' },
      ],
    },
    { label: '직원 관리', icon: <MdPerson />, path: '/shop/staff' },
  ],
  STAFF: [
    { label: '대시보드', icon: <MdDashboard />, path: '/shop/dashboard' },
    { label: '예약', icon: <MdCalendarMonth />, path: '/shop/bookings' },
    { label: '고객 관리', icon: <MdPeople />, path: '/shop/customers' },
    {
      label: '회원권',
      icon: <MdLoyalty />,
      path: '#staff-membership',
      children: [
        { label: '회원권 이력', icon: <MdFactCheck />, path: '/shop/memberships/overview' },
      ],
    },
    {
      label: '정기구독',
      icon: <MdAutorenew />,
      path: '#staff-subscription',
      children: [
        { label: '정기구독 이력', icon: <MdFactCheck />, path: '/shop/subscriptions/overview' },
      ],
    },
    {
      label: '수납',
      icon: <MdPointOfSale />,
      path: '#staff-payment',
      children: [
        { label: '수납 처리', icon: <MdPointOfSale />, path: '/shop/payments/checkout' },
        { label: '수납 이력', icon: <MdReceiptLong />, path: '/shop/payments/history' },
      ],
    },
    {
      label: '관리',
      icon: <MdSettings />,
      path: '#staff-settings',
      children: [
        { label: '마이페이지', icon: <MdPerson />, path: '/shop/my-page' },
      ],
    },
  ],
}

interface FlyoutPortalProps {
  anchorRef: React.RefObject<HTMLButtonElement | null>
  children: React.ReactNode
  onClose: () => void
}

function FlyoutPortal({ anchorRef, children, onClose }: FlyoutPortalProps) {
  // 초기값을 {0,0}으로 두고 effect에서 재계산하면, 화면에 (0,0)으로 한 프레임 그려졌다가
  // 제 위치로 튀는 깜빡임이 생김 — 마운트 시점에 이미 anchorRef는 채워져 있으니 최초 렌더부터
  // 바로 계산하고, 혹시 모를 레이아웃 변동 대비로 useLayoutEffect(페인트 전에 동기 실행)로 보정
  const [pos, setPos] = useState(() => {
    const rect = anchorRef.current?.getBoundingClientRect()
    return rect ? { top: rect.top, left: rect.right + 4 } : { top: 0, left: 0 }
  })

  useLayoutEffect(() => {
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
    document.addEventListener('click', handler)
    return () => document.removeEventListener('click', handler)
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

  const effectiveRole: MenuRole = (() => {
    if (!user) return 'STAFF'
    if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN') return user.role
    return (getActiveShop(user)?.role ?? 'STAFF') as MenuRole
  })()
  const activeShop = user && user.role !== 'SUPER_ADMIN' && user.role !== 'ADMIN'
    ? getActiveShop(user)
    : undefined
  // 마이그레이션 중이라 핵심 로직(예약/고객/서비스/직원)에만 집중하려고 나머지 메뉴는 잠깐 숨김.
  // 다시 다 보이게 하려면 .filter(...) 줄만 지우면 됨.
  const VISIBLE_MENU_LABELS = new Set(['대시보드', '예약', '고객 관리', '서비스 관리', '회원권', '정기구독', '수납', '직원 관리', '관리'])
  const menus: MenuItem[] = (menuByRole[effectiveRole] ?? []).filter((m) =>
    VISIBLE_MENU_LABELS.has(m.label)
  )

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
          <button
            className={`${styles.toggleBtn} ${styles.desktopOnly}`}
            onClick={toggleSidebar}
          >
            <BsLayoutSidebar size={22} />
          </button>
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
            const hasChildren = !!menu.children?.length
            // path가 '#'인 부모 메뉴(하위메뉴만 있는 묶음)는 location.pathname이랑 절대 안 맞아서,
            // 하위 메뉴 중 하나가 활성이면 부모도 같이 색이 유지되게 함 — 안 그러면 플라이아웃을
            // 닫는 순간(= 하위 메뉴로 이동한 직후) "지금 이 섹션 안에 있다"는 표시가 사라져버림
            const isActive =
              location.pathname === menu.path ||
              (hasChildren && menu.children!.some((c) => location.pathname === c.path))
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
          <div className={styles.themeToggle} onClick={!sidebarOpen ? toggleTheme : undefined}>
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

          <div className={styles.userInfo}>
            <div className={styles.avatar}>
              {user?.picture ? (
                <img src={user.picture} className={styles.avatarImg} alt="" />
              ) : (
                <span className={styles.avatarInitial}>
                  {user?.name?.charAt(0).toUpperCase() ?? 'U'}
                </span>
              )}
            </div>
            {sidebarOpen && (
              <div className={styles.userDetail}>
                <span className={styles.userName}>
                  {user?.name ?? user?.email}
                </span>
                <span className={styles.userRole}>
                  {activeShop ? (
                    <>
                      {effectiveRole === 'OWNER' && <span className={styles.ownerStar}>★</span>}
                      {roleLabel[effectiveRole]}
                    </>
                  ) : (
                    roleLabel[effectiveRole]
                  )}
                </span>
              </div>
            )}
            {sidebarOpen && (
              <button
                type="button"
                className={styles.logoutBtn}
                onClick={handleSignOut}
                aria-label="로그아웃"
              >
                <IoLogOutOutline className={styles.logoutIcon} />
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  )
}

export default Sidebar
