import type { ColDef } from 'ag-grid-community'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MdClose, MdKeyboardArrowDown, MdSearch } from 'react-icons/md'
import AdminPageHeader from '../../../components/admin/AdminPageHeader.tsx'
import FilterPanel from '../../../components/admin/FilterPanel.tsx'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import Pagination from '../../../components/ui/pagination/Pagination.tsx'
import { useAllCustomerMemberships } from '../../../features/memberships/api/useMemberships.ts'
import type { CustomerMembershipOverview, MembershipType } from '../../../features/memberships/types.ts'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import { getDefaultDateRange } from '../../../utils/dateRange.ts'
import { formatDateLong, formatPhoneNumber } from '../../../utils/format.ts'
import { useUIStore } from '../../../store/uiStore.ts'
import { membershipToRow, type PaymentHistoryRow } from '../payments/paymentHistory.ts'
import PaymentReceiptModal from '../payments/PaymentReceiptModal.tsx'
import styles from './MembershipOverviewPage.module.css'

const PAGE_SIZE = 15

type UsageStatus = 'active' | 'exhausted' | 'expired' | 'refunded'

const STATUS_OPTIONS: { label: string; value: UsageStatus | undefined }[] = [
  { label: '전체', value: undefined },
  { label: '사용중', value: 'active' },
  { label: '소진', value: 'exhausted' },
  { label: '만료', value: 'expired' },
  { label: '환불', value: 'refunded' },
]

const TYPE_OPTIONS: { label: string; value: MembershipType | undefined }[] = [
  { label: '전체', value: undefined },
  { label: '금액형', value: 'AMOUNT' },
  { label: '횟수형', value: 'COUNT' },
]

const typeLabel: Record<MembershipType, string> = { AMOUNT: '금액형', COUNT: '횟수형' }
const statusLabel: Record<UsageStatus, string> = { active: '사용중', exhausted: '소진', expired: '만료', refunded: '환불' }
const statusVariant: Record<UsageStatus, 'success' | 'warning' | 'neutral' | 'danger'> = {
  active: 'success', exhausted: 'warning', expired: 'neutral', refunded: 'danger',
}

function getUsageStatus(m: CustomerMembershipOverview): UsageStatus {
  if (m.is_refunded) return 'refunded'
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

function getUsagePercent(m: CustomerMembershipOverview): number {
  const total = m.type === 'AMOUNT' ? (m.total_amount ?? 0) : (m.total_count ?? 0)
  const remaining = m.type === 'AMOUNT' ? (m.remaining_amount ?? 0) : (m.remaining_count ?? 0)
  if (total <= 0) return 0
  return Math.min(100, Math.max(0, Math.round((remaining / total) * 100)))
}

// 상태 뱃지(사용중/소진/만료)랑 같은 색 언어를 쓰는 바 — 퍼센트는 높은데 바 색은 "만료"로
// 따로 노는 것처럼 보이면 헷갈리니까 색은 getUsageStatus 기준으로 통일
function UsageBar({ m }: { m: CustomerMembershipOverview }) {
  const percent = getUsagePercent(m)
  const s = getUsageStatus(m)
  return (
    <div className={styles.usageBarCell}>
      <div className={styles.usageBarTrack}>
        <div
          className={`${styles.usageBarFill} ${styles[`usageBarFill_${statusVariant[s]}`]}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <span className={styles.usagePercentText}>{percent}%</span>
      <span className={styles.usageFractionText}>({formatUsage(m)})</span>
    </div>
  )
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
  const shopId = (user ? getActiveShop(user)?.shop_id : undefined) ?? ''
  const isMobile = useIsMobile(1279)
  const isTrulyMobile = useIsMobile(767)
  const { sidebarOpen } = useUIStore()

  const [page, setPage] = useState(0)
  const [search, setSearch] = useState<string | undefined>()
  const [status, setStatus] = useState<UsageStatus | undefined>()
  const [type, setType] = useState<MembershipType | undefined>()
  const [membershipName, setMembershipName] = useState<string | undefined>()
  const [dateFrom, setDateFrom] = useState(() => getDefaultDateRange().from)
  const [dateTo, setDateTo] = useState(() => getDefaultDateRange().to)
  const [filterModalOpen, setFilterModalOpen] = useState(false)
  const [mobileSearchInput, setMobileSearchInput] = useState(search ?? '')
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const [receiptModalOpen, setReceiptModalOpen] = useState(false)
  const [selectedRow, setSelectedRow] = useState<PaymentHistoryRow | null>(null)
  const mobileFilterRef = useRef<HTMLDivElement>(null)
  const mobileDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const openReceipt = (m: CustomerMembershipOverview) => {
    setSelectedRow(membershipToRow(m))
    setReceiptModalOpen(true)
  }

  const { data: memberships = [], isLoading, isFetching } = useAllCustomerMemberships(userId)

  // 외부에서(필터 초기화 등) search가 바뀌면 모바일 입력칸도 맞춰 보여줌 — 사용자가 직접 타이핑할
  // 땐 debounce된 핸들러만 거치므로 아래 비교에 안 걸림
  const [prevSearch, setPrevSearch] = useState(search)
  if (search !== prevSearch) {
    setPrevSearch(search)
    setMobileSearchInput(search ?? '')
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

  const handleMobileSearchChange = (value: string) => {
    setMobileSearchInput(value)
    if (mobileDebounceRef.current) clearTimeout(mobileDebounceRef.current)
    mobileDebounceRef.current = setTimeout(() => {
      setSearch(value.trim() || undefined)
      setPage(0)
    }, 300)
  }

  const resetFilter = () => {
    setSearch(undefined)
    setStatus(undefined)
    setType(undefined)
    setMembershipName(undefined)
    const defaultRange = getDefaultDateRange()
    setDateFrom(defaultRange.from)
    setDateTo(defaultRange.to)
    setMobileSearchInput('')
    setPage(0)
  }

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

  const defaultDateRange = getDefaultDateRange()
  const hasFilter =
    search !== undefined || status !== undefined || type !== undefined || membershipName !== undefined ||
    dateFrom !== defaultDateRange.from || dateTo !== defaultDateRange.to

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
    if (membershipName) {
      const q = membershipName.toLowerCase()
      result = result.filter((m) => m.name.toLowerCase().includes(q))
    }
    if (dateFrom) {
      result = result.filter((m) => m.purchased_at.slice(0, 10) >= dateFrom)
    }
    if (dateTo) {
      result = result.filter((m) => m.purchased_at.slice(0, 10) <= dateTo)
    }
    return result
  }, [memberships, search, status, type, membershipName, dateFrom, dateTo])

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
    { field: 'customer_phone', headerName: '연락처', width: 130, valueFormatter: (p) => formatPhoneNumber(p.value) },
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
      // 바 길이를 행마다 비교하려면 바 시작 위치가 고정돼야 해서 왼쪽 정렬 —
      // 오른쪽 정렬하면 뒤에 붙는 괄호 텍스트 길이에 따라 바 시작점이 행마다 달라짐
      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'flex-start' },
      cellRenderer: (p: { data?: CustomerMembershipOverview }) => (p.data ? <UsageBar m={p.data} /> : null),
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
      field: 'updated_by_name',
      headerName: '수정자',
      width: 100,
      valueFormatter: (p) => p.value || '-',
    },
    {
      headerName: '',
      width: 60,
      resizable: false,
      cellRenderer: (p: { data?: CustomerMembershipOverview }) => (
        <button className={styles.detailBtn} onClick={() => p.data && openReceipt(p.data)}>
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
        title="회원권 이력"
        subtitle={
          dateFrom && dateTo
            ? `${formatDateLong(dateFrom)} ~ ${formatDateLong(dateTo)}에 총 ${filtered.length}건의 회원권이 있습니다`
            : `총 ${filtered.length}건의 회원권이 있습니다`
        }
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
              placeholder="고객명 또는 연락처로 검색..."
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
              className={`${styles.mobileExpandToggle} ${(status !== undefined || type !== undefined || membershipName !== undefined || dateFrom !== defaultDateRange.from || dateTo !== defaultDateRange.to) ? styles.mobileExpandToggleActive : ''}`}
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
              <div className={styles.mobileExpandRow}>
                <span className={styles.mobileExpandLabel}>회원권</span>
                <input
                  className={styles.mobileNameInput}
                  placeholder="회원권 이름으로 검색..."
                  value={membershipName ?? ''}
                  onChange={(e) => { setMembershipName(e.target.value.trim() || undefined); setPage(0) }}
                />
              </div>
              <div className={styles.mobileExpandRow}>
                <span className={styles.mobileExpandLabel}>기간</span>
                <div className={styles.mobileDateRangeInputs}>
                  <input
                    type="date"
                    className={styles.mobileDateInput}
                    value={dateFrom}
                    max={dateTo || undefined}
                    onChange={(e) => { setDateFrom(e.target.value); setPage(0) }}
                  />
                  <input
                    type="date"
                    className={styles.mobileDateInput}
                    value={dateTo}
                    min={dateFrom || undefined}
                    onChange={(e) => { setDateTo(e.target.value); setPage(0) }}
                  />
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
                <button className={styles.detailBtn} onClick={() => openReceipt(m)}>
                  <MdSearch size={16} />
                </button>
              </div>
              <div className={styles.cardBody}>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>연락처</span>
                  <span className={styles.cardValue}>{formatPhoneNumber(m.customer_phone)}</span>
                </div>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>회원권</span>
                  <span className={styles.cardValue}>{m.name}</span>
                </div>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>사용량</span>
                  <UsageBar m={m} />
                </div>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>유효기간</span>
                  <span className={styles.cardValue}>{formatValidPeriod(m)}</span>
                </div>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>남은기간</span>
                  <StatusBadge label={formatDaysLeftLabel(getDaysLeft(m))} variant={getDaysLeftVariant(getDaysLeft(m))} />
                </div>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>수정자</span>
                  <span className={styles.cardValue}>{m.updated_by_name || '-'}</span>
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
          searchPlaceholder="고객명 또는 연락처로 검색..."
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
            {
              label: '회원권',
              value: membershipName,
              type: 'text',
              textPlaceholder: '회원권 이름으로 검색...',
              onChange: (v) => { setMembershipName(v as string | undefined); setPage(0) },
            },
            {
              label: '기간',
              value: dateFrom || dateTo ? 'x' : undefined,
              type: 'date-range',
              dateFrom,
              dateTo,
              onChange: () => {},
              onDateRangeChange: (from, to) => { setDateFrom(from); setDateTo(to); setPage(0) },
            },
          ]}
        />
      )}

      <PaymentReceiptModal
        isOpen={receiptModalOpen}
        onClose={() => setReceiptModalOpen(false)}
        row={selectedRow}
        shopId={shopId}
      />
    </div>
  )
}
