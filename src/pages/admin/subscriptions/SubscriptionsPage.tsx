import { useQueryClient } from '@tanstack/react-query'
import type { ColDef } from 'ag-grid-community'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { MdClose, MdKeyboardArrowDown, MdSearch, MdTune } from 'react-icons/md'
import { qk } from '../../../api/queryKeys.ts'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import PulseDot from '../../../components/ui/dot/PulseDot.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import Pagination from '../../../components/ui/pagination/Pagination.tsx'
import { getSubscriptions } from '../../../features/admin/subscriptions/api/subscriptions.api.ts'
import { useSubscriptions } from '../../../features/admin/subscriptions/api/useSubscriptions.ts'
import type { Subscription, SubscriptionStatus } from '../../../features/admin/subscriptions/types.ts'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import { getPageState, savePageState } from '../../../store/pageStateStore.ts'
import { useUIStore } from '../../../store/uiStore.ts'
import SubscriptionDetailModal from './SubscriptionDetailModal.tsx'
import SubscriptionFilterPanel from './SubscriptionFilterPanel.tsx'
import styles from './SubscriptionsPage.module.css'

const PAGE_SIZE = 16

const statusLabel: Record<SubscriptionStatus, string> = {
  trialing: '체험중',
  active: '활성',
  paused: '일시정지',
  cancelled: '해지',
}

const statusVariant: Record<SubscriptionStatus, 'success' | 'neutral' | 'info' | 'danger'> = {
  trialing: 'info',
  active: 'success',
  paused: 'neutral',
  cancelled: 'danger',
}

function formatDate(date?: string) {
  if (!date) return '-'
  return new Date(date).toLocaleDateString('ko-KR')
}

type SubsPageState = { page: number; shopName?: string; status?: string }

export default function SubscriptionsPage() {
  const location = useLocation()
  const fromPin = (location.state as { fromPin?: boolean } | null)?.fromPin === true
  const saved = fromPin ? getPageState<SubsPageState>(location.pathname) : undefined

  const isMobile = useIsMobile(1279)
  const isTrulyMobile = useIsMobile(767)
  const { sidebarOpen } = useUIStore()
  const mobileDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [page, setPage] = useState(saved?.page ?? 0)
  const [shopName, setShopName] = useState<string | undefined>(saved?.shopName)
  const [status, setStatus] = useState<string | undefined>(saved?.status)
  const [filterModalOpen, setFilterModalOpen] = useState(false)
  const [mobileNameInput, setMobileNameInput] = useState('')
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const mobileFilterRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!mobileExpanded) return
    const handler = (e: MouseEvent) => {
      if (!mobileFilterRef.current?.contains(e.target as Node))
        setMobileExpanded(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [mobileExpanded])

  useEffect(() => {
    setMobileNameInput(shopName ?? '')
  }, [shopName])

  const handleMobileNameChange = (value: string) => {
    setMobileNameInput(value)
    if (mobileDebounceRef.current) clearTimeout(mobileDebounceRef.current)
    mobileDebounceRef.current = setTimeout(() => {
      setShopName(value.trim() || undefined)
      setPage(0)
    }, 300)
  }

  const queryClient = useQueryClient()
  const { data, isLoading, isFetching } = useSubscriptions(page, PAGE_SIZE, shopName, status)
  const items = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      const isTyping =
        tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement).isContentEditable
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault()
        if (!isMobile) setFilterModalOpen(true)
        return
      }
      if (e.key === 'Backspace' && !filterModalOpen && !isTyping) {
        setShopName(undefined)
        setStatus(undefined)
        setPage(0)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [filterModalOpen, isMobile])

  useEffect(() => {
    if (page < totalPages - 1) {
      queryClient.prefetchQuery({
        queryKey: qk.subscriptions.list(page + 1, PAGE_SIZE, shopName, status),
        queryFn: () => getSubscriptions({ page: page + 1, size: PAGE_SIZE, shop_name: shopName, status }),
      })
    }
    if (page > 0) {
      queryClient.prefetchQuery({
        queryKey: qk.subscriptions.list(page - 1, PAGE_SIZE, shopName, status),
        queryFn: () => getSubscriptions({ page: page - 1, size: PAGE_SIZE, shop_name: shopName, status }),
      })
    }
  }, [page, totalPages, shopName, status, queryClient])

  useEffect(() => {
    savePageState(location.pathname, { page, shopName, status })
  }, [page, shopName, status, location.pathname])

  const handleFilterApply = (newShopName: string | undefined, newStatus: string | undefined) => {
    setShopName(newShopName)
    setStatus(newStatus)
    setPage(0)
  }

  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [selectedSub, setSelectedSub] = useState<Subscription | null>(null)

  const colDefs = useMemo<ColDef<Subscription>[]>(() => [
    { field: 'shop_name', headerName: '매장', flex: 2 },
    { field: 'plan_name', headerName: '플랜', flex: 1, valueFormatter: (p) => p.value ?? '-' },
    {
      field: 'status',
      headerName: '상태',
      width: 110,
      cellRenderer: (p: { value: SubscriptionStatus }) => (
        <StatusBadge label={statusLabel[p.value]} variant={statusVariant[p.value]} />
      ),
    },
    {
      field: 'billing_cycle',
      headerName: '결제주기',
      width: 100,
      valueFormatter: (p) => p.value === 'annual' ? '연간' : '월간',
    },
    {
      field: 'current_period_start',
      headerName: '구독 시작',
      flex: 1,
      valueFormatter: (p) => formatDate(p.value),
    },
    {
      field: 'current_period_end',
      headerName: '구독 만료',
      flex: 1,
      valueFormatter: (p) => formatDate(p.value),
    },
    {
      headerName: '',
      width: 80,
      resizable: false,
      cellRenderer: (p: { data: Subscription }) => (
        <button
          className={styles.detailBtn}
          onClick={() => {
            setSelectedSub(p.data)
            setDetailModalOpen(true)
          }}
        >
          <MdSearch size={16} />
        </button>
      ),
    },
  ], [])

  const hasFilter = shopName !== undefined || status !== undefined

  const STATUS_MOBILE_OPTIONS = [
    { label: '전체', value: undefined },
    { label: '체험중', value: 'trialing' },
    { label: '활성', value: 'active' },
    { label: '일시정지', value: 'paused' },
    { label: '해지', value: 'cancelled' },
  ] as const

  if (isLoading && !data) return (
    <div className={styles.pageLoader}>
      <Spinner />
    </div>
  )

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>구독 관리</h1>
          <p className={styles.subtitle}>총 {total}건의 구독이 등록되어 있습니다</p>
        </div>
        <div className={styles.actions}>
          <button
            className={`${styles.filterBtn} ${hasFilter ? styles.filterBtnActive : ''}`}
            onClick={() => setFilterModalOpen(true)}
            title="필터 (Ctrl+F / ⌘F)"
          >
            <MdTune size={18} />
            {hasFilter && <PulseDot variant="adaptive" />}
          </button>
          {hasFilter && (
            <button
              className={styles.filterResetBtn}
              onClick={() => {
                setShopName(undefined)
                setStatus(undefined)
                setPage(0)
              }}
              title="필터 초기화"
            >
              <MdClose size={14} />
              초기화
            </button>
          )}
        </div>
      </div>

      {/* 모바일: 인라인 필터 */}
      {isMobile && (
        <div ref={mobileFilterRef} className={styles.mobileFilter}>
          <div
            className={`${styles.mobileFilterPanel} ${mobileExpanded ? styles.mobileFilterPanelOpen : ''} ${hasFilter ? styles.mobileFilterPanelActive : ''}`}
          >
            <MdSearch size={18} className={styles.mobileFilterIcon} />
            <input
              className={styles.mobileFilterInput}
              placeholder="매장명으로 검색..."
              value={mobileNameInput}
              onChange={(e) => handleMobileNameChange(e.target.value)}
            />
            {hasFilter && (
              <button
                className={styles.mobileResetBtn}
                onClick={() => {
                  setShopName(undefined)
                  setStatus(undefined)
                  setPage(0)
                  setMobileNameInput('')
                }}
              >
                <MdClose size={14} />
              </button>
            )}
            <span className={styles.mobileFilterDivider} />
            <button
              className={`${styles.mobileExpandToggle} ${status !== undefined ? styles.mobileExpandToggleActive : ''}`}
              onClick={() => setMobileExpanded((v) => !v)}
            >
              <MdKeyboardArrowDown
                size={20}
                className={`${styles.mobileExpandIcon} ${mobileExpanded ? styles.mobileExpandIconOpen : ''}`}
              />
            </button>
          </div>

          <div
            className={`${styles.mobileExpandSection} ${mobileExpanded ? styles.mobileExpandSectionOpen : ''}`}
          >
            <div className={styles.mobileExpandInner}>
              <div className={styles.mobileExpandRow}>
                <span className={styles.mobileExpandLabel}>상태</span>
                <div className={styles.mobileStatusChips}>
                  {STATUS_MOBILE_OPTIONS.map((opt) => (
                    <button
                      key={String(opt.value)}
                      className={`${styles.mobileStatusChip} ${status === opt.value ? styles.mobileStatusChipActive : ''}`}
                      onClick={() => {
                        setStatus(opt.value)
                        setPage(0)
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PC: AG Grid */}
      <div className={isFetching ? styles.contentFading : undefined}>
        <DataGrid rowData={items} columnDefs={colDefs} fixedRows={PAGE_SIZE} />
      </div>

      {/* 데스크탑: 페이지네이션 */}
      <div className={styles.desktopPagination}>
        <Pagination page={page} totalPages={totalPages} total={total} onChange={setPage} />
      </div>

      {/* 모바일: 하단 고정 페이지네이션 바 */}
      {isMobile && (
        <div
          className={styles.mobilePaginationBar}
          style={isTrulyMobile ? {} : { left: sidebarOpen ? '270px' : '64px' }}
        >
          <Pagination page={page} totalPages={totalPages} total={total} onChange={setPage} />
        </div>
      )}

      {/* 모바일: 카드 */}
      <div className={`${styles.cardList}${isFetching ? ` ${styles.contentFading}` : ''}`}>
        {items.map((sub) => (
          <div key={sub.subscription_id} className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.cardLeft}>
                <span className={styles.cardName}>{sub.shop_name}</span>
                <StatusBadge
                  label={statusLabel[sub.status]}
                  variant={statusVariant[sub.status]}
                />
              </div>
              <button
                className={styles.detailBtn}
                onClick={() => {
                  setSelectedSub(sub)
                  setDetailModalOpen(true)
                }}
              >
                <MdSearch size={16} />
              </button>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>플랜</span>
                <span className={styles.cardValue}>{sub.plan_name ?? '-'}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>결제주기</span>
                <span className={styles.cardValue}>{sub.billing_cycle === 'annual' ? '연간' : '월간'}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>구독 만료</span>
                <span className={styles.cardValue}>{formatDate(sub.current_period_end)}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {!isMobile && (
        <SubscriptionFilterPanel
          isOpen={filterModalOpen}
          onClose={() => setFilterModalOpen(false)}
          shopName={shopName}
          status={status}
          onFilterChange={handleFilterApply}
        />
      )}

      <SubscriptionDetailModal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        subscription={selectedSub}
        onSaved={() => setDetailModalOpen(false)}
      />
    </div>
  )
}
