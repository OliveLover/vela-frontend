import { driver } from 'driver.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { IoLogOutOutline, IoNotificationsOutline } from 'react-icons/io5'
import { MdKeyboardArrowDown, MdOutlineCampaign, MdOutlineExplore, MdPerson } from 'react-icons/md'
import { RiPushpin2Fill, RiPushpinLine } from 'react-icons/ri'
import { useLocation, useNavigate } from 'react-router-dom'
import { useMe } from '../../features/account/api/useAccount.ts'
import { useChangelog, useMarkChangelogSeen } from '../../features/changelog/api/useChangelog.ts'
import { getActivityTargetRoute, getActivityVisual, splitActorFromMessage } from '../../features/notifications/activityVisual.tsx'
import { useActivityStream } from '../../features/notifications/useActivityStream.ts'
import { useTutorial } from '../../features/tutorials/api/useTutorials.ts'
import { useAuth } from '../../hooks/useAuth.ts'
import ChangelogViewerModal from '../../pages/admin/changelog/ChangelogViewerModal.tsx'
import { getActiveShop, useAuthStore } from '../../store/authStore.ts'
import { useNotificationStore } from '../../store/notificationStore.ts'
import { toast } from '../../store/toastStore.ts'
import { useUIStore } from '../../store/uiStore.ts'
import { formatRelativeTime } from '../../utils/format.ts'
import { roleLabel } from '../../utils/roleLabel.ts'
import { routeLabels } from '../../utils/routeLabels.ts'
import PulseDot from '../ui/dot/PulseDot.tsx'
import styles from './Header.module.css'

const CHANGELOG_DISMISSED_KEY = 'vela_changelog_dismissed_date'
// 페이지 내 이동(라우트 전환)마다 Header가 다시 마운트돼도 팝업이 또 뜨지 않도록, 모듈
// 스코프에 "이번 로드에서 이미 띄웠는지"를 들고 있음 — 새로고침/새 창에서는 다시 초기화됨
let autoPopupShownThisLoad = false

function todayDateStr(): string {
  return new Date().toISOString().slice(0, 10)
}

// 본인 계정 뱃지 옆에 역할별로 다르게 붙이는 이모지(2026-11-22)
const ROLE_EMOJI: Record<string, string> = {
  OWNER: '☀️',
  MANAGER: '🌙',
  STAFF: '⭐',
  SUPER_ADMIN: '🌌',
}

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
  const [changelogViewerOpen, setChangelogViewerOpen] = useState(false)
  const effectiveRole = !user
    ? 'STAFF'
    : user.role === 'SUPER_ADMIN' || user.role === 'ADMIN'
      ? user.role
      : (getActiveShop(user)?.role ?? user.role)
  const activeShop = user && user.role !== 'SUPER_ADMIN' && user.role !== 'ADMIN'
    ? getActiveShop(user)
    : undefined

  useActivityStream(activeShop?.shop_id)

  // 버전 변경 로그 — userId가 있는 세션(OWNER/SUPER_ADMIN)만 "안 읽은 개수"를 계산할 수 있음
  // (MANAGER/STAFF는 ShopUser만 있고 User가 없어서 lastSeenChangelogAt을 추적할 길이 없음,
  // 2026-10-24 User/ShopUser 분리 — 그래서 이 role들은 뱃지 자체를 숨김)
  const canTrackChangelog = effectiveRole === 'OWNER' || effectiveRole === 'SUPER_ADMIN'
  const { data: allChangelogEntries = [] } = useChangelog()
  // 관리자가 비활성화한 공지는 관리 화면(그리드)에는 계속 보이지만, 일반 사용자에게 뜨는
  // 이 알림 목록/뱃지 계산에서는 제외함(2026-11-22)
  const changelogEntries = useMemo(() => allChangelogEntries.filter((e) => e.is_active), [allChangelogEntries])
  const { data: me } = useMe(canTrackChangelog)
  const markChangelogSeenMut = useMarkChangelogSeen()
  const unseenChangelogCount = canTrackChangelog
    ? changelogEntries.filter((entry) => !me?.last_seen_changelog_at || new Date(entry.released_at) > new Date(me.last_seen_changelog_at)).length
    : 0

  const openChangelogViewer = () => setChangelogViewerOpen(true)

  const handleDismissChangelogToday = () => {
    localStorage.setItem(CHANGELOG_DISMISSED_KEY, todayDateStr())
    setChangelogViewerOpen(false)
  }

  // 뷰어가 열릴 때(수동 클릭이든 아래 자동 팝업이든) 안 읽은 공지가 있으면 읽음 처리하고,
  // "이번 로드에서 이미 띄웠음" 모듈 플래그도 여기서 세움(렌더링 중엔 외부 변수를 못 바꾸므로
  // 실제 부수효과는 effect 안에서만 함)
  useEffect(() => {
    if (!changelogViewerOpen) return
    autoPopupShownThisLoad = true
    if (unseenChangelogCount > 0) markChangelogSeenMut.mutate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [changelogViewerOpen])

  // 로그인/새로고침 직후 공지사항이 있으면 한 번 자동으로 띄움 — "오늘 하루 보지 않기"를
  // 누른 날짜와 오늘이 같으면 건너뜀(2026-11-22). 데이터 로딩 전엔 판단 불가하므로, 렌더링
  // 중 비교 패턴으로 "이번 로드에서 평가해봤는지"를 추적함(useEffect 안에서 setState하는 걸
  // 피하기 위함)
  const [autoPopupChecked, setAutoPopupChecked] = useState(false)
  if (!autoPopupChecked && !autoPopupShownThisLoad && changelogEntries.length > 0) {
    setAutoPopupChecked(true)
    let dismissedDate: string | null
    try {
      dismissedDate = localStorage.getItem(CHANGELOG_DISMISSED_KEY)
    } catch {
      dismissedDate = null
    }
    if (dismissedDate !== todayDateStr()) {
      setChangelogViewerOpen(true)
    }
  }

  // 화면별 가이드 투어 — 현재 경로에 등록된 스텝이 있을 때만 도움말 버튼을 보여줌
  const { data: tutorial } = useTutorial(location.pathname)

  const handleStartTour = () => {
    if (!tutorial || tutorial.steps.length === 0) return
    driver({
      showProgress: true,
      overlayOpacity: 0.6,
      nextBtnText: '다음',
      prevBtnText: '이전',
      doneBtnText: '완료',
      progressText: '{{current}} / {{total}}',
      steps: tutorial.steps.map((step) => ({
        element: step.selector,
        popover: { title: step.title, description: step.content },
        // 모바일/데스크톱마다 다른 레이아웃이 렌더되므로, 지금 화면에 없는 셀렉터는
        // 투어를 멈추지 않고 그냥 건너뜀
        skipMissingElement: true,
      })),
    }).drive()
  }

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
        {/* 화면별 튜토리얼 — 등록된 내용이 있는 경로에서만 노출 */}
        {tutorial && tutorial.steps.length > 0 && (
          <button
            className={styles.iconBtn}
            onClick={handleStartTour}
            title="이 화면 가이드 투어"
          >
            <MdOutlineExplore size={16} />
          </button>
        )}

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

        {/* 버전 변경 로그 — 기존 매장 알림(useNotificationStore/useActivityStream)과는 완전히
            별개 데이터/아이콘(2026-11-22). 작은 드롭다운 없이 클릭하면 바로 전체 뷰어 모달이 열림 */}
        {canTrackChangelog && (
          <button
            type="button"
            className={styles.iconBtn}
            onClick={openChangelogViewer}
            title="공지사항"
          >
            <MdOutlineCampaign size={16} />
            {unseenChangelogCount > 0 && <PulseDot right={2} />}
          </button>
        )}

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
                {ROLE_EMOJI[effectiveRole] && <span className={styles.ownerStar}>{ROLE_EMOJI[effectiveRole]}</span>}
                {roleLabel[effectiveRole]}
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

      <ChangelogViewerModal
        isOpen={changelogViewerOpen}
        onClose={() => setChangelogViewerOpen(false)}
        onDismissToday={handleDismissChangelogToday}
        entries={changelogEntries}
      />
    </header>
  )
}

export default Header
