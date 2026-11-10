import { useEffect, useRef, useState } from 'react'
import { IoLogOutOutline, IoNotificationsOutline } from 'react-icons/io5'
import { MdKeyboardArrowDown, MdPerson } from 'react-icons/md'
import { RiPushpin2Fill, RiPushpinLine } from 'react-icons/ri'
import { useLocation, useNavigate } from 'react-router-dom'
import { getActivityTargetRoute, getActivityVisual, splitActorFromMessage } from '../../features/notifications/activityVisual.tsx'
import { useActivityStream } from '../../features/notifications/useActivityStream.ts'
import { useAuth } from '../../hooks/useAuth.ts'
import { getActiveShop, useAuthStore } from '../../store/authStore.ts'
import { useNotificationStore } from '../../store/notificationStore.ts'
import { toast } from '../../store/toastStore.ts'
import { useUIStore } from '../../store/uiStore.ts'
import { formatRelativeTime } from '../../utils/format.ts'
import { roleLabel } from '../../utils/roleLabel.ts'
import { routeLabels } from '../../utils/routeLabels.ts'
import PulseDot from '../ui/dot/PulseDot.tsx'
import styles from './Header.module.css'

function Header() {
  const navigate = useNavigate()
  const location = useLocation()
  const { sidebarOpen, pinnedTabs, pinTab, unpinTab, clearPinnedTabs } = useUIStore()
  const { user } = useAuthStore()
  const { signOut } = useAuth()
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const accountMenuRef = useRef<HTMLDivElement>(null)
  const [notifOpen, setNotifOpen] = useState(false)
  const notifRef = useRef<HTMLDivElement>(null)
  const { activities, unseenCount, markAllSeen } = useNotificationStore()
  const effectiveRole = !user
    ? 'STAFF'
    : user.role === 'SUPER_ADMIN' || user.role === 'ADMIN'
      ? user.role
      : (getActiveShop(user)?.role ?? user.role)
  const activeShop = user && user.role !== 'SUPER_ADMIN' && user.role !== 'ADMIN'
    ? getActiveShop(user)
    : undefined

  useActivityStream(activeShop?.shop_id)

  const currentPath = location.pathname
  const isPinned = pinnedTabs.some((t) => t.path === currentPath)
  const pendingPin = useRef(false)
  const pinTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      const isTyping =
        tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement).isContentEditable

      if (isTyping) return

      if (e.code === 'KeyT' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        pendingPin.current = true
        if (pinTimer.current) clearTimeout(pinTimer.current)
        pinTimer.current = setTimeout(() => { pendingPin.current = false }, 700)
        return
      }

      if (!pendingPin.current) return
      pendingPin.current = false
      if (pinTimer.current) clearTimeout(pinTimer.current)

      const idx = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(e.code)
      if (idx === -1 || idx >= pinnedTabs.length) return
      e.preventDefault()
      navigate(pinnedTabs[idx].path, { state: { fromPin: true } })
    }

    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [pinnedTabs, navigate])

  useEffect(() => {
    if (!accountMenuOpen) return
    const handleOutside = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [accountMenuOpen])

  useEffect(() => {
    if (!notifOpen) return
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [notifOpen])

  const handleSignOut = () => {
    setAccountMenuOpen(false)
    clearPinnedTabs()
    signOut()
    navigate('/login')
  }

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
            onClick={() => navigate(tab.path, { state: { fromPin: true } })}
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
        <div className={styles.notifWrap} ref={notifRef}>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => {
              setNotifOpen((v) => !v)
              if (!notifOpen) markAllSeen()
            }}
          >
            <IoNotificationsOutline size={16} />
            {unseenCount > 0 && <PulseDot right={2} />}
          </button>

          {notifOpen && (
            <div className={styles.notifDropdown}>
              <div className={styles.notifHeader}>
                알림
                {activities.length > 0 && <span className={styles.notifCount}>{activities.length}</span>}
              </div>
              {activities.length === 0 ? (
                <div className={styles.notifEmpty}>
                  <IoNotificationsOutline size={24} className={styles.notifEmptyIcon} />
                  아직 알림이 없어요
                </div>
              ) : (
                <div className={styles.notifList}>
                  {activities.map((activity) => {
                    const { icon, color } = getActivityVisual(activity.message)
                    const { actorPart, restPart } = splitActorFromMessage(activity.message)
                    const route = getActivityTargetRoute(activity, effectiveRole === 'OWNER')
                    return (
                      <button
                        type="button"
                        key={activity.activity_id}
                        className={`${styles.notifItem} ${route ? styles.notifItemClickable : ''}`}
                        onClick={() => {
                          if (!route) return
                          setNotifOpen(false)
                          navigate(route.path, { state: route.state })
                        }}
                      >
                        <span className={styles.notifIconBadge} style={{ background: color }}>
                          {icon}
                        </span>
                        <div className={styles.notifBody}>
                          <span className={styles.notifMessage}>
                            {actorPart && <strong className={styles.notifActor}>{actorPart}</strong>}
                            {restPart}
                          </span>
                          <span className={styles.notifTime}>{formatRelativeTime(activity.created_at)}</span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 유저 */}
        <div className={styles.accountMenuWrap} ref={accountMenuRef}>
          <button
            type="button"
            className={styles.accountTrigger}
            onClick={() => setAccountMenuOpen((v) => !v)}
          >
            <div className={styles.avatar}>
              {user?.picture ? (
                <img src={user.picture} className={styles.avatarImg} alt="" />
              ) : (
                (user?.name?.charAt(0) ?? 'U')
              )}
            </div>
            <div className={styles.userInfo}>
              <span className={styles.userName}>{user?.name ?? user?.email}</span>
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
            <MdKeyboardArrowDown
              size={16}
              className={`${styles.accountChevron} ${accountMenuOpen ? styles.accountChevronOpen : ''}`}
            />
          </button>

          {accountMenuOpen && (
            <div className={styles.accountDropdown}>
              {(effectiveRole === 'OWNER' || effectiveRole === 'MANAGER' || effectiveRole === 'STAFF') && (
                <button
                  type="button"
                  className={styles.accountDropdownItem}
                  onClick={() => {
                    setAccountMenuOpen(false)
                    navigate(effectiveRole === 'OWNER' ? '/owner/my-page' : '/shop/my-page')
                  }}
                >
                  <MdPerson size={16} />
                  마이페이지
                </button>
              )}
              <button
                type="button"
                className={styles.accountDropdownItem}
                onClick={handleSignOut}
              >
                <IoLogOutOutline size={16} />
                로그아웃
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

export default Header
