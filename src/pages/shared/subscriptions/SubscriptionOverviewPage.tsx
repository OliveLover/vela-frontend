import type { ColDef } from 'ag-grid-community'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MdClose, MdKeyboardArrowDown, MdSearch } from 'react-icons/md'
import AdminPageHeader from '../../../components/admin/AdminPageHeader.tsx'
import FilterPanel from '../../../components/admin/FilterPanel.tsx'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import Pagination from '../../../components/ui/pagination/Pagination.tsx'
import { useAllCustomerSubscriptions } from '../../../features/subscriptions/api/useSubscriptions.ts'
import type { CustomerSubscriptionOverview, CycleUnit, SubscriptionItemType } from '../../../features/subscriptions/types.ts'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import { getDefaultDateRange } from '../../../utils/dateRange.ts'
import { formatDateLong, formatPhoneNumber } from '../../../utils/format.ts'
import { useUIStore } from '../../../store/uiStore.ts'
import { subscriptionToRow, type PaymentHistoryRow } from '../payments/paymentHistory.ts'
import PaymentReceiptModal from '../payments/PaymentReceiptModal.tsx'
import styles from './SubscriptionOverviewPage.module.css'

const PAGE_SIZE = 15

type UsageStatus = 'active' | 'exhausted' | 'expired' | 'refunded'

const STATUS_OPTIONS: { label: string; value: UsageStatus | undefined }[] = [
  { label: '전체', value: undefined },
  { label: '사용중', value: 'active' },
  { label: '소진', value: 'exhausted' },
  { label: '만료', value: 'expired' },
  { label: '환불', value: 'refunded' },
]

const CYCLE_OPTIONS: { label: string; value: CycleUnit | undefined }[] = [
  { label: '전체', value: undefined },
  { label: '주', value: 'WEEK' },
  { label: '월', value: 'MONTH' },
]

const TYPE_OPTIONS: { label: string; value: SubscriptionItemType | undefined }[] = [
  { label: '전체', value: undefined },
  { label: '금액형', value: 'AMOUNT' },
  { label: '횟수형', value: 'COUNT' },
]

const cycleLabel: Record<CycleUnit, string> = { WEEK: '주', MONTH: '월' }
const typeLabel: Record<SubscriptionItemType, string> = { AMOUNT: '금액형', COUNT: '횟수형' }
const statusLabel: Record<UsageStatus, string> = { active: '사용중', exhausted: '소진', expired: '만료', refunded: '환불' }
const statusVariant: Record<UsageStatus, 'success' | 'warning' | 'neutral' | 'danger'> = {
  active: 'success', exhausted: 'warning', expired: 'neutral', refunded: 'danger',
}

// 구독 항목은 횟수형이면 항상, 금액형도 이월 없이 설정돼 있으면 주기마다 그대로 리셋되므로
// "소진"은 회원권처럼 영구적인 게 아니라 이번 주기만 다 쓴 상태 — 만료/환불만 영구적인 상태임
function getUsageStatus(s: CustomerSubscriptionOverview): UsageStatus {
  if (s.is_refunded) return 'refunded'
  if (s.is_expired) return 'expired'
  const remaining = s.type === 'AMOUNT' ? (s.remaining_amount ?? 0) : (s.remaining_count ?? 0)
  if (remaining <= 0) return 'exhausted'
  return 'active'
}

function formatUsage(s: CustomerSubscriptionOverview): string {
  if (s.type === 'AMOUNT') {
    return `${(s.remaining_amount ?? 0).toLocaleString()} / ${(s.amount_per_cycle ?? 0).toLocaleString()}원`
  }
  return `${s.remaining_count ?? 0} / ${s.count_per_cycle ?? 0}회`
}

function getUsagePercent(s: CustomerSubscriptionOverview): number {
  const total = s.type === 'AMOUNT' ? (s.amount_per_cycle ?? 0) : (s.count_per_cycle ?? 0)
  const remaining = s.type === 'AMOUNT' ? (s.remaining_amount ?? 0) : (s.remaining_count ?? 0)
  if (total <= 0) return 0
  return Math.min(100, Math.max(0, Math.round((remaining / total) * 100)))
}

// 상태 뱃지(사용중/소진/만료)랑 같은 색 언어를 쓰는 바 — 회원권 이력 페이지와 같은 패턴.
// 바 시작 위치가 행마다 흔들리면 비교가 안 되니 괄호 텍스트 길이와 무관하게 왼쪽 정렬로 둠
function UsageBar({ s }: { s: CustomerSubscriptionOverview }) {
  const percent = getUsagePercent(s)
  const status = getUsageStatus(s)
  return (
    <div className={styles.usageBarCell}>
      <div className={styles.usageBarTrack}>
        <div
          className={`${styles.usageBarFill} ${styles[`usageBarFill_${statusVariant[status]}`]}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <span className={styles.usagePercentText}>{percent}%</span>
      <span className={styles.usageFractionText}>({formatUsage(s)})</span>
    </div>
  )
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ko-KR')
}

function formatValidPeriod(s: CustomerSubscriptionOverview): string {
  return `${formatDate(s.purchased_at)} ~ ${formatDate(s.expires_at)}`
}

const DAYS_LEFT_WARNING_THRESHOLD = 14

// 만료 지났으면 음수(또는 0)까지 그대로 반환 — 날짜 차이만 계산, 자정 기준
function getDaysLeft(s: CustomerSubscriptionOverview): number {
  const diffMs = new Date(s.expires_at).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)
  return Math.round(diffMs / (1000 * 60 * 60 * 24))
}

function formatDaysLeftLabel(days: number): string {
  if (days < 0) return '만료'
  return `${days}일 남음`
}

function getDaysLeftVariant(days: number): 'success' | 'warning' | 'neutral' {
  if (days < 0) return 'neutral'
  if (days <= DAYS_LEFT_WARNING_THRESHOLD) return 'warning'
  return 'success'
}

export default function SubscriptionOverviewPage() {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const shopId = (user ? getActiveShop(user)?.shop_id : undefined) ?? ''
  const isMobile = useIsMobile(1279)
  const isTrulyMobile = useIsMobile(767)
  const { sidebarOpen } = useUIStore()

  const [page, setPage] = useState(0)
  const [search, setSearch] = useState<string | undefined>()
  const [status, setStatus] = useState<UsageStatus | undefined>()
  const [cycle, setCycle] = useState<CycleUnit | undefined>()
  const [itemType, setItemType] = useState<SubscriptionItemType | undefined>()
  const [subscriptionName, setSubscriptionName] = useState<string | undefined>()
  const [dateFrom, setDateFrom] = useState(() => getDefaultDateRange().from)
  const [dateTo, setDateTo] = useState(() => getDefaultDateRange().to)
  const [filterModalOpen, setFilterModalOpen] = useState(false)
  const [mobileSearchInput, setMobileSearchInput] = useState(search ?? '')
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const [receiptModalOpen, setReceiptModalOpen] = useState(false)
  const [selectedRow, setSelectedRow] = useState<PaymentHistoryRow | null>(null)
  const mobileFilterRef = useRef<HTMLDivElement>(null)
  const mobileDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const openReceipt = (s: CustomerSubscriptionOverview) => {
    setSelectedRow(subscriptionToRow(s))
    setReceiptModalOpen(true)
  }

  const { data: subscriptions = [], isLoading, isFetching } = useAllCustomerSubscriptions(userId)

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
    setCycle(undefined)
    setItemType(undefined)
    setSubscriptionName(undefined)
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
  const hasFilter = search !== undefined || status !== undefined || cycle !== undefined
    || itemType !== undefined || subscriptionName !== undefined
    || dateFrom !== defaultDateRange.from || dateTo !== defaultDateRange.to

  const filtered = useMemo(() => {
    let result = subscriptions
    if (search) {
      const q = search.toLowerCase()
      result = result.filter(
        (s) => s.customer_name.toLowerCase().includes(q) || s.customer_phone.includes(search.trim())
      )
    }
    if (status !== undefined) {
      result = result.filter((s) => getUsageStatus(s) === status)
    }
    if (cycle !== undefined) {
      result = result.filter((s) => s.cycle_unit === cycle)
    }
    if (itemType !== undefined) {
      result = result.filter((s) => s.type === itemType)
    }
    if (subscriptionName) {
      const q = subscriptionName.toLowerCase()
      result = result.filter((s) => s.name.toLowerCase().includes(q))
    }
    if (dateFrom) {
      result = result.filter((s) => s.purchased_at.slice(0, 10) >= dateFrom)
    }
    if (dateTo) {
      result = result.filter((s) => s.purchased_at.slice(0, 10) <= dateTo)
    }
    return result
  }, [subscriptions, search, status, cycle, itemType, subscriptionName, dateFrom, dateTo])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageItems = useMemo(
    () => filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [filtered, page]
  )

  const colDefs: ColDef<CustomerSubscriptionOverview>[] = [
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
    { field: 'name', headerName: '구독명', flex: 2 },
    { field: 'service_name', headerName: '서비스', flex: 2 },
    {
      field: 'type',
      headerName: '타입',
      width: 70,
      cellRenderer: (p: { value: SubscriptionItemType }) => (
        <StatusBadge label={typeLabel[p.value]} variant={p.value === 'AMOUNT' ? 'info' : 'teal'} />
      ),
    },
    {
      field: 'cycle_unit',
      headerName: '주기',
      width: 65,
      cellRenderer: (p: { value: CycleUnit }) => (
        <StatusBadge label={cycleLabel[p.value]} variant="neutral" />
      ),
    },
    {
      headerName: '사용량',
      flex: 1,
      minWidth: 260,
      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'flex-start' },
      cellRenderer: (p: { data?: CustomerSubscriptionOverview }) => (p.data ? <UsageBar s={p.data} /> : null),
    },
    {
      headerName: '다음 충전일',
      width: 110,
      valueGetter: (p) => (p.data && !p.data.is_expired ? formatDate(p.data.next_refill_at) : '-'),
    },
    {
      headerName: '유효기간',
      flex: 1,
      minWidth: 195,
      valueGetter: (p) => (p.data ? formatValidPeriod(p.data) : ''),
    },
    {
      headerName: '남은기간',
      width: 95,
      cellRenderer: (p: { data?: CustomerSubscriptionOverview }) => {
        if (!p.data) return null
        const days = getDaysLeft(p.data)
        return <StatusBadge label={formatDaysLeftLabel(days)} variant={getDaysLeftVariant(days)} />
      },
    },
    {
      headerName: '상태',
      width: 75,
      cellRenderer: (p: { data?: CustomerSubscriptionOverview }) => {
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
      cellRenderer: (p: { data?: CustomerSubscriptionOverview }) => (
        <button className={styles.detailBtn} onClick={() => p.data && openReceipt(p.data)}>
          <MdSearch size={16} />
        </button>
      ),
    },
  ]

  if (isLoading && !subscriptions.length) {
    return <div className={styles.pageLoader}><Spinner /></div>
  }

  return (
    <div className={styles.page}>
      <AdminPageHeader
        title="정기구독 이력"
        subtitle={
          dateFrom && dateTo
            ? `${formatDateLong(dateFrom)} ~ ${formatDateLong(dateTo)}에 총 ${filtered.length}건의 구독이 있습니다`
            : `총 ${filtered.length}건의 구독이 있습니다`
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
              className={`${styles.mobileExpandToggle} ${(status !== undefined || cycle !== undefined || itemType !== undefined || subscriptionName !== undefined || dateFrom !== defaultDateRange.from || dateTo !== defaultDateRange.to) ? styles.mobileExpandToggleActive : ''}`}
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
                <span className={styles.mobileExpandLabel}>주기</span>
                <div className={styles.mobileStatusChips}>
                  {CYCLE_OPTIONS.map((opt) => (
                    <button
                      key={String(opt.value)}
                      className={`${styles.mobileStatusChip} ${cycle === opt.value ? styles.mobileStatusChipActive : ''}`}
                      onClick={() => { setCycle(opt.value); setPage(0) }}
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
                      className={`${styles.mobileStatusChip} ${itemType === opt.value ? styles.mobileStatusChipActive : ''}`}
                      onClick={() => { setItemType(opt.value); setPage(0) }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className={styles.mobileExpandRow}>
                <span className={styles.mobileExpandLabel}>구독명</span>
                <input
                  className={styles.mobileNameInput}
                  placeholder="구독 이름으로 검색..."
                  value={subscriptionName ?? ''}
                  onChange={(e) => { setSubscriptionName(e.target.value.trim() || undefined); setPage(0) }}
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
        {pageItems.map((s) => {
          const usageStatus = getUsageStatus(s)
          return (
            <div key={s.item_id} className={styles.card}>
              <div className={styles.cardHeader}>
                <div className={styles.cardLeft}>
                  <span className={styles.cardName}>{s.customer_name}</span>
                  <StatusBadge label={typeLabel[s.type]} variant={s.type === 'AMOUNT' ? 'info' : 'teal'} />
                  <StatusBadge label={cycleLabel[s.cycle_unit]} variant="neutral" />
                  <StatusBadge label={statusLabel[usageStatus]} variant={statusVariant[usageStatus]} />
                </div>
                <button className={styles.detailBtn} onClick={() => openReceipt(s)}>
                  <MdSearch size={16} />
                </button>
              </div>
              <div className={styles.cardBody}>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>연락처</span>
                  <span className={styles.cardValue}>{formatPhoneNumber(s.customer_phone)}</span>
                </div>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>구독명</span>
                  <span className={styles.cardValue}>{s.name}</span>
                </div>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>서비스</span>
                  <span className={styles.cardValue}>{s.service_name}</span>
                </div>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>사용량</span>
                  <UsageBar s={s} />
                </div>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>다음 충전일</span>
                  <span className={styles.cardValue}>{s.is_expired ? '-' : formatDate(s.next_refill_at)}</span>
                </div>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>유효기간</span>
                  <span className={styles.cardValue}>{formatValidPeriod(s)}</span>
                </div>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>남은기간</span>
                  <StatusBadge label={formatDaysLeftLabel(getDaysLeft(s))} variant={getDaysLeftVariant(getDaysLeft(s))} />
                </div>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>수정자</span>
                  <span className={styles.cardValue}>{s.updated_by_name || '-'}</span>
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
              label: '주기',
              value: cycle,
              options: CYCLE_OPTIONS,
              onChange: (v) => { setCycle(v as CycleUnit | undefined); setPage(0) },
            },
            {
              label: '타입',
              value: itemType,
              options: TYPE_OPTIONS,
              onChange: (v) => { setItemType(v as SubscriptionItemType | undefined); setPage(0) },
            },
            {
              label: '구독명',
              value: subscriptionName,
              type: 'text',
              textPlaceholder: '구독 이름으로 검색...',
              onChange: (v) => { setSubscriptionName(v as string | undefined); setPage(0) },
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
