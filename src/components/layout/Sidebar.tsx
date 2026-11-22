import { useCallback, useEffect, useState } from 'react'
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
  MdOutlineCampaign,
  MdOutlineExplore,
  MdPeople,
  MdPerson,
  MdPhotoLibrary,
  MdPointOfSale,
  MdReceiptLong,
  MdSettings,
  MdStore,
} from 'react-icons/md'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.ts'
import logoDark from '../../assets/favicon/favicon.svg'
import logoWhite from '../../assets/favicon/favicon-white.svg'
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
    { label: '점검모드', icon: <MdSettings />, path: '/admin/settings' },
    { label: '공지사항', icon: <MdOutlineCampaign />, path: '/admin/changelog' },
    { label: '가이드 투어', icon: <MdOutlineExplore />, path: '/admin/tutorials' },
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
    {
      label: '고객 관리',
      icon: <MdPeople />,
      path: '#owner-customer',
      children: [
        { label: '고객 관리', icon: <MdPeople />, path: '/owner/customers' },
        { label: '시술 사진', icon: <MdPhotoLibrary />, path: '/owner/photo-gallery' },
      ],
    },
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
    {
      label: '관리',
      icon: <MdSettings />,
      path: '#owner-settings',
      children: [
        { label: '매장 설정', icon: <MdStore />, path: '/owner/settings' },
        // 구독(SaaS 요금제) 메뉴 — 지금은 실사용자 테스트 기간이라 무료로 쓰게 하느라 잠깐 숨김
        // (2026-11-08). 다시 보이게 하려면 이 주석 지우고 아래 줄만 살리면 됨
        // { label: '구독', icon: <MdCardMembership />, path: '/owner/subscription' },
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
    {
      label: '고객 관리',
      icon: <MdPeople />,
      path: '#shop-customer',
      children: [
        { label: '고객 관리', icon: <MdPeople />, path: '/shop/customers' },
        { label: '시술 사진', icon: <MdPhotoLibrary />, path: '/shop/photo-gallery' },
      ],
    },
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
    {
      label: '관리',
      icon: <MdSettings />,
      path: '#manager-settings',
      children: [
        { label: '마이페이지', icon: <MdPerson />, path: '/shop/my-page' },
      ],
    },
  ],
  STAFF: [
    { label: '대시보드', icon: <MdDashboard />, path: '/shop/dashboard' },
    { label: '예약', icon: <MdCalendarMonth />, path: '/shop/bookings' },
    {
      label: '고객 관리',
      icon: <MdPeople />,
      path: '#staff-customer',
      children: [
        { label: '고객 관리', icon: <MdPeople />, path: '/shop/customers' },
        { label: '시술 사진', icon: <MdPhotoLibrary />, path: '/shop/photo-gallery' },
      ],
    },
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
  // ref 대신 열 당시의 버튼 엘리먼트를 그냥 값으로 받음 — 렌더링 중 ref.current를 읽지 않기 위함
  anchorEl: HTMLButtonElement | null
  children: React.ReactNode
  onClose: () => void
}

// 플라이아웃 메뉴의 min-width(Sidebar.module.css)와 맞춰서, 화면 오른쪽 밖으로 잘려나가지
// 않게 clamp하는 데 씀 — 모바일처럼 사이드바(드로어)가 화면 거의 전체를 차지하는 좁은
// 화면에서, 버튼 바로 오른쪽에 그대로 띄우면 메뉴가 뷰포트 밖으로 넘어가 잘려 보였음
const FLYOUT_WIDTH = 180

function computeFlyoutPos(anchorEl: HTMLButtonElement | null) {
  if (!anchorEl) return { top: 0, left: 0 }
  const rect = anchorEl.getBoundingClientRect()
  const left = Math.min(rect.right + 4, window.innerWidth - FLYOUT_WIDTH - 8)
  return { top: rect.top, left: Math.max(8, left) }
}

function FlyoutPortal({ anchorEl, children, onClose }: FlyoutPortalProps) {
  const [pos, setPos] = useState(() => computeFlyoutPos(anchorEl))

  // anchorEl이 바뀌면(열릴 때 등) 위치를 다시 계산 — effect 대신 렌더링 중 비교로 처리해
  // 화면에 (0,0)으로 한 프레임 그려졌다가 튀는 깜빡임 없이 바로 제 위치에 그려짐
  const [prevAnchorEl, setPrevAnchorEl] = useState(anchorEl)
  if (anchorEl !== prevAnchorEl) {
    setPrevAnchorEl(anchorEl)
    setPos(computeFlyoutPos(anchorEl))
  }

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (anchorEl && !anchorEl.contains(e.target as Node)) {
        onClose()
      }
    }
    document.addEventListener('click', handler)
    return () => document.removeEventListener('click', handler)
  }, [anchorEl, onClose])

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
  const [openFlyoutAnchorEl, setOpenFlyoutAnchorEl] = useState<HTMLButtonElement | null>(null)
  const { signOut } = useAuth()

  const effectiveRole: MenuRole = (() => {
    if (!user) return 'STAFF'
    if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN') return user.role
    return (getActiveShop(user)?.role ?? 'STAFF') as MenuRole
  })()
  const activeShop = user && user.role !== 'SUPER_ADMIN' && user.role !== 'ADMIN'
    ? getActiveShop(user)
    : undefined
  // 마이그레이션 중이라 핵심 로직(예약/고객/서비스/직원)에만 집중하려고 나머지 메뉴는 잠깐 숨김.
  // 다시 다 보이게 하려면 .filter(...) 줄만 지우면 됨. SUPER_ADMIN/ADMIN은 이 마이그레이션과
  // 무관한 별개 메뉴 세트라 이 필터 대상에서 제외(2026-11-22 — 안 그러면 관리자 메뉴가
  // '대시보드' 하나만 남고 전부 숨겨짐)
  const VISIBLE_MENU_LABELS = new Set(['대시보드', '예약', '고객 관리', '서비스 관리', '회원권', '정기구독', '수납', '직원 관리', '관리'])
  const isAdminRole = effectiveRole === 'SUPER_ADMIN' || effectiveRole === 'ADMIN'
  const menus: MenuItem[] = (menuByRole[effectiveRole] ?? []).filter((m) =>
    isAdminRole || VISIBLE_MENU_LABELS.has(m.label)
  )

  const closeFlyout = useCallback(() => {
    setOpenFlyout(null)
    setOpenFlyoutAnchorEl(null)
  }, [])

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
          <div className={styles.logoBrand}>
            <img
              src={logoDark}
              alt=""
              className={`${styles.logoIcon} ${!sidebarOpen ? styles.logoIconHidden : ''}`}
              aria-hidden="true"
            />
            <img
              src={logoWhite}
              alt=""
              className={`${styles.logoIconDark} ${!sidebarOpen ? styles.logoIconHidden : ''}`}
              aria-hidden="true"
            />
            <span
              className={`${styles.logoText} ${!sidebarOpen ? styles.logoTextHidden : ''}`}
            >
              VELA
            </span>
          </div>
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

            return (
              <div key={menu.path} className={styles.menuItem}>
                <button
                  className={`${styles.menuBtn} ${isActive || isOpen ? styles.active : ''}`}
                  onClick={(e) => {
                    if (hasChildren) {
                      if (isOpen) {
                        setOpenFlyout(null)
                        setOpenFlyoutAnchorEl(null)
                      } else {
                        setOpenFlyout(menu.path)
                        setOpenFlyoutAnchorEl(e.currentTarget)
                      }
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
                    anchorEl={openFlyoutAnchorEl}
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
