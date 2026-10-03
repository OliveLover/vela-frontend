import type { ColDef } from 'ag-grid-community'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MdClose, MdKeyboardArrowDown, MdSearch } from 'react-icons/md'
import AdminPageHeader from '../../../components/admin/AdminPageHeader.tsx'
import FilterPanel from '../../../components/admin/FilterPanel.tsx'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import Pagination from '../../../components/ui/pagination/Pagination.tsx'
import { useAllCustomerMemberships, useUpdateCustomerMembershipExpiry } from '../../../features/memberships/api/useMemberships.ts'
import type { CustomerMembershipOverview, MembershipType } from '../../../features/memberships/types.ts'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import { useAuthStore } from '../../../store/authStore.ts'
import { useUIStore } from '../../../store/uiStore.ts'
import MembershipDetailModal from './MembershipDetailModal.tsx'
import styles from './MembershipOverviewPage.module.css'

const PAGE_SIZE = 15

type UsageStatus = 'active' | 'exhausted' | 'expired'

const STATUS_OPTIONS: { label: string; value: UsageStatus | undefined }[] = [
  { label: '전체', value: undefined },
  { label: '사용중', value: 'active' },
  { label: '소진', value: 'exhausted' },
  { label: '만료', value: 'expired' },
]

const TYPE_OPTIONS: { label: string; value: MembershipType | undefined }[] = [
  { label: '전체', value: undefined },
  { label: '금액형', value: 'AMOUNT' },
  { label: '횟수형', value: 'COUNT' },
]

const typeLabel: Record<MembershipType, string> = { AMOUNT: '금액형', COUNT: '횟수형' }
const statusLabel: Record<UsageStatus, string> = { active: '사용중', exhausted: '소진', expired: '만료' }
const statusVariant: Record<UsageStatus, 'success' | 'warning' | 'neutral'> = {
  active: 'success', exhausted: 'warning', expired: 'neutral',
}

function getUsageStatus(m: CustomerMembershipOverview): UsageStatus {
  if (m.is_expired) return 'expired'
  const remaining = m.type === 'AMOUNT' ? (m.remaining_amount ?? 0) : (m.remaining_count ?? 0)
  if (remaining <= 0) return 'exhausted'
  return 'active'
}

function formatUsage(m: CustomerMembershipOverview): string {
  if (m.type === 'AMOUNT') {
    return `${(m.remaining_amount ?? 0).toLocaleString()} / ${(m.total_amount ?? 0).toLocaleString()}원`
  }
  return `${m.remaining_count ?? 0} / ${m.total_count ?? 0}회`
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ko-KR')
}

function formatValidPeriod(m: CustomerMembershipOverview): string {
  return `${formatDate(m.purchased_at)} ~ ${m.expires_at ? formatDate(m.expires_at) : '무기한'}`
}

const DAYS_LEFT_WARNING_THRESHOLD = 14

// 무기한이면 null, 만료지났으면 음수(또는 0)까지 그대로 반환 — 날짜 차이만 계산, 자정 기준
function getDaysLeft(m: CustomerMembershipOverview): number | null {
  if (!m.expires_at) return null
  const diffMs = new Date(m.expires_at).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)
  return Math.round(diffMs / (1000 * 60 * 60 * 24))
}

function formatDaysLeftLabel(days: number | null): string {
  if (days === null) return '무기한'
  if (days < 0) return '만료'
  return `${days}일 남음`
}

function getDaysLeftVariant(days: number | null): 'success' | 'warning' | 'neutral' {
  if (days === null) return 'neutral'
  if (days < 0) return 'neutral'
  if (days <= DAYS_LEFT_WARNING_THRESHOLD) return 'warning'
  return 'success'
}

export default function MembershipOverviewPage() {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const isMobile = useIsMobile(1279)
  const isTrulyMobile = useIsMobile(767)
  const { sidebarOpen } = useUIStore()

  const [page, setPage] = useState(0)
  const [search, setSearch] = useState<string | undefined>()
  // "현황"답게 기본값은 사용중인 것만 — 소진/만료 같은 지난 기록은 필터로 직접 꺼내봄
  const [status, setStatus] = useState<UsageStatus | undefined>('active')
  const [type, setType] = useState<MembershipType | undefined>()
  const [filterModalOpen, setFilterModalOpen] = useState(false)
  const [mobileSearchInput, setMobileSearchInput] = useState('')
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const mobileFilterRef = useRef<HTMLDivElement>(null)
  const mobileDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const { data: memberships = [], isLoading, isFetching } = useAllCustomerMemberships(userId)
  const updateExpiryMut = useUpdateCustomerMembershipExpiry(userId)
  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [detailMembership, setDetailMembership] = useState<CustomerMembershipOverview | null>(null)

  const openDetail = (m: CustomerMembershipOverview) => {
    setDetailMembership(m)
    setDetailModalOpen(true)
  }

  const handleSaveExpiry = (membershipId: string, expiresAt: string | null) => {
    updateExpiryMut.mutate({ membershipId, expiresAt })
  }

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
    setMobileSearchInput(search ?? '')
  }, [search])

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
        resetFilter()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [filterModalOpen, isMobile])

  const handleMobileSearchChange = (value: string) => {
    setMobileSearchInput(value)
    if (mobileDebounceRef.current) clearTimeout(mobileDebounceRef.current)
    mobileDebounceRef.current = setTimeout(() => {
      setSearch(value.trim() || undefined)
      setPage(0)
    }, 300)
  }

  // 다른 페이지들과 똑같이 초기화는 "전체"(필터 없음)로 — 처음 들어왔을 때만 기본값이 '사용중'이고,
  // 초기화 버튼을 누르면 hasFilter가 false가 되면서 필터 표시/버튼 자체가 사라져야 일관됨
  const resetFilter = () => {
    setSearch(undefined)
    setStatus(undefined)
    setType(undefined)
    setMobileSearchInput('')
    setPage(0)
  }

  const hasFilter = search !== undefined || status !== undefined || type !== undefined

  const filtered = useMemo(() => {
    let result = memberships
    if (search) {
      const q = search.toLowerCase()
      result = result.filter(
        (m) => m.customer_name.toLowerCase().includes(q) || m.customer_phone.includes(search.trim())
      )
    }
    if (status !== undefined) {
      result = result.filter((m) => getUsageStatus(m) === status)
    }
    if (type !== undefined) {
      result = result.filter((m) => m.type === type)
    }
    return result
  }, [memberships, search, status, type])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageItems = useMemo(
    () => filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [filtered, page]
  )

  const colDefs: ColDef<CustomerMembershipOverview>[] = [
    {
      headerName: '#',
      width: 56,
      pinned: 'left',
      resizable: false,
      sortable: false,
      valueGetter: (p) => (p.node?.rowIndex ?? 0) + 1 + page * PAGE_SIZE,
    },
    { field: 'customer_name', headerName: '고객명', width: 110 },
    { field: 'customer_phone', headerName: '전화번호', width: 130 },
    { field: 'name', headerName: '회원권', flex: 1 },
    {
      field: 'type',
      headerName: '타입',
      width: 90,
      cellRenderer: (p: { value: MembershipType }) => (
        <StatusBadge label={typeLabel[p.value]} variant={p.value === 'AMOUNT' ? 'info' : 'teal'} />
      ),
    },
    {
      headerName: '사용량',
      flex: 1,
      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end' },
      valueGetter: (p) => (p.data ? formatUsage(p.data) : ''),
    },
    {
      headerName: '유효기간',
      flex: 1,
      valueGetter: (p) => (p.data ? formatValidPeriod(p.data) : ''),
    },
    {
      headerName: '남은기간',
      width: 110,
      cellRenderer: (p: { data?: CustomerMembershipOverview }) => {
        if (!p.data) return null
        const days = getDaysLeft(p.data)
        return <StatusBadge label={formatDaysLeftLabel(days)} variant={getDaysLeftVariant(days)} />
      },
    },
    {
      headerName: '상태',
      width: 100,
      cellRenderer: (p: { data?: CustomerMembershipOverview }) => {
        if (!p.data) return null
        const s = getUsageStatus(p.data)
        return <StatusBadge label={statusLabel[s]} variant={statusVariant[s]} />
      },
    },
    {
      headerName: '',
      width: 80,
      resizable: false,
      cellRenderer: (p: { data?: CustomerMembershipOverview }) => (
        <button className={styles.detailBtn} onClick={() => p.data && openDetail(p.data)}>
          <MdSearch size={16} />
        </button>
      ),
    },
  ]

  if (isLoading && !memberships.length) {
    return <div className={styles.pageLoader}><Spinner /></div>
  }

  return (
    <div className={styles.page}>
      <AdminPageHeader
        title="회원권 현황"
        subtitle={`총 ${filtered.length}건의 회원권이 있습니다`}
        hasFilter={hasFilter}
        onFilterOpen={() => setFilterModalOpen(true)}
        onFilterReset={resetFilter}
      />

      {/* 모바일: 인라인 필터 */}
      {isMobile && (
        <div ref={mobileFilterRef} className={styles.mobileFilter}>
          <div
            className={`${styles.mobileFilterPanel} ${mobileExpanded ? styles.mobileFilterPanelOpen : ''} ${hasFilter ? styles.mobileFilterPanelActive : ''}`}
          >
            <MdSearch size={18} className={styles.mobileFilterIcon} />
            <input
              className={styles.mobileFilterInput}
              placeholder="고객명 또는 전화번호로 검색..."
              value={mobileSearchInput}
              onChange={(e) => handleMobileSearchChange(e.target.value)}
            />
            {hasFilter && (
              <button className={styles.mobileResetBtn} onClick={resetFilter}>
                <MdClose size={14} />
              </button>
            )}
            <span className={styles.mobileFilterDivider} />
            <button
              className={`${styles.mobileExpandToggle} ${(status !== undefined || type !== undefined) ? styles.mobileExpandToggleActive : ''}`}
              onClick={() => setMobileExpanded((v) => !v)}
            >
              <MdKeyboardArrowDown
                size={20}
                className={`${styles.mobileExpandIcon} ${mobileExpanded ? styles.mobileExpandIconOpen : ''}`}
              />
            </button>
          </div>

          <div className={`${styles.mobileExpandSection} ${mobileExpanded ? styles.mobileExpandSectionOpen : ''}`}>
            <div className={styles.mobileExpandInner}>
              <div className={styles.mobileExpandRow}>
                <span className={styles.mobileExpandLabel}>상태</span>
                <div className={styles.mobileStatusChips}>
                  {STATUS_OPTIONS.map((opt) => (
                    <button
                      key={String(opt.value)}
                      className={`${styles.mobileStatusChip} ${status === opt.value ? styles.mobileStatusChipActive : ''}`}
                      onClick={() => { setStatus(opt.value); setPage(0) }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className={styles.mobileExpandRow}>
                <span className={styles.mobileExpandLabel}>타입</span>
                <div className={styles.mobileStatusChips}>
                  {TYPE_OPTIONS.map((opt) => (
                    <button
                      key={String(opt.value)}
                      className={`${styles.mobileStatusChip} ${type === opt.value ? styles.mobileStatusChipActive : ''}`}
                      onClick={() => { setType(opt.value); setPage(0) }}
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
      <DataGrid
        rowData={pageItems}
        columnDefs={colDefs}
        fixedRows={PAGE_SIZE}
        isFetching={isFetching}
      />

      {/* 데스크탑 페이지네이션 */}
      <div className={styles.desktopPagination}>
        <Pagination page={page} totalPages={totalPages} total={filtered.length} onChange={setPage} />
      </div>

      {/* 모바일 하단 고정 페이지네이션 바 */}
      {isMobile && (
        <div
          className={styles.mobilePaginationBar}
          style={isTrulyMobile ? {} : { left: sidebarOpen ? '270px' : '64px' }}
        >
          <Pagination page={page} totalPages={totalPages} total={filtered.length} onChange={setPage} />
        </div>
      )}

      {/* 모바일: 카드 */}
      <div className={`${styles.cardList}${isFetching ? ` ${styles.contentFading}` : ''}`}>
        {pageItems.map((m) => {
          const s = getUsageStatus(m)
          return (
            <div key={m.membership_id} className={styles.card}>
              <div className={styles.cardHeader}>
                <div className={styles.cardLeft}>
                  <span className={styles.cardName}>{m.customer_name}</span>
                  <StatusBadge label={typeLabel[m.type]} variant={m.type === 'AMOUNT' ? 'info' : 'teal'} />
                  <StatusBadge label={statusLabel[s]} variant={statusVariant[s]} />
                </div>
                <div className={styles.cardBtns}>
                  <button className={styles.detailBtn} onClick={() => openDetail(m)}>
                    <MdSearch size={16} />
                  </button>
                </div>
              </div>
              <div className={styles.cardBody}>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>전화번호</span>
                  <span className={styles.cardValue}>{m.customer_phone}</span>
                </div>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>회원권</span>
                  <span className={styles.cardValue}>{m.name}</span>
                </div>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>사용량</span>
                  <span className={styles.cardValue}>{formatUsage(m)}</span>
                </div>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>유효기간</span>
                  <span className={styles.cardValue}>{formatValidPeriod(m)}</span>
                </div>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>남은기간</span>
                  <StatusBadge label={formatDaysLeftLabel(getDaysLeft(m))} variant={getDaysLeftVariant(getDaysLeft(m))} />
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {!isMobile && (
        <FilterPanel
          isOpen={filterModalOpen}
          onClose={() => setFilterModalOpen(false)}
          searchPlaceholder="고객명 또는 전화번호로 검색..."
          searchValue={search}
          onSearchChange={(v) => { setSearch(v); setPage(0) }}
          bubbles={[
            {
              label: '상태',
              value: status,
              options: STATUS_OPTIONS,
              onChange: (v) => { setStatus(v as UsageStatus | undefined); setPage(0) },
            },
            {
              label: '타입',
              value: type,
              options: TYPE_OPTIONS,
              onChange: (v) => { setType(v as MembershipType | undefined); setPage(0) },
            },
          ]}
        />
      )}

      <MembershipDetailModal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        membership={detailMembership}
        onSave={handleSaveExpiry}
      />
    </div>
  )
}
