import type { ColDef } from 'ag-grid-community'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MdClose, MdKeyboardArrowDown, MdSearch } from 'react-icons/md'
import AdminPageHeader from '../../../components/admin/AdminPageHeader.tsx'
import FilterPanel from '../../../components/admin/FilterPanel.tsx'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import Pagination from '../../../components/ui/pagination/Pagination.tsx'
import { usePaymentHistoryAll } from '../../../features/bookings/api/useBookings.ts'
import { useAllCreditTopUps } from '../../../features/customers/api/useCustomers.ts'
import { useAllCustomerMemberships } from '../../../features/memberships/api/useMemberships.ts'
import { useAllCustomerSubscriptions } from '../../../features/subscriptions/api/useSubscriptions.ts'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import { getDefaultDateRange } from '../../../utils/dateRange.ts'
import { formatDateLong, formatPhoneNumber } from '../../../utils/format.ts'
import { useUIStore } from '../../../store/uiStore.ts'
import {
  bookingToRow,
  creditTopUpToRow,
  formatAmount,
  membershipToRow,
  mergeByCheckoutId,
  subscriptionToRow,
  type PaymentHistoryRow,
} from './paymentHistory.ts'
import PaymentReceiptModal from './PaymentReceiptModal.tsx'
import styles from './PaymentHistoryPage.module.css'

const PAGE_SIZE = 15

type StatusKey = '결제' | '미수금' | '취소' | '노쇼' | '환불' | '충전'

const STATUS_OPTIONS: { label: string; value: StatusKey | undefined }[] = [
  { label: '전체', value: undefined },
  { label: '결제', value: '결제' },
  { label: '미수금', value: '미수금' },
  { label: '취소', value: '취소' },
  { label: '노쇼', value: '노쇼' },
  { label: '환불', value: '환불' },
  { label: '충전', value: '충전' },
]

export default function PaymentHistoryPage() {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const shopId = (user ? getActiveShop(user)?.shop_id : undefined) ?? ''
  const role = user ? getActiveShop(user)?.role : undefined
  const isMobile = useIsMobile(1279)
  const isTrulyMobile = useIsMobile(767)
  const { sidebarOpen } = useUIStore()

  const [page, setPage] = useState(0)
  const [search, setSearch] = useState<string | undefined>()
  const [status, setStatus] = useState<StatusKey | undefined>()
  const [itemName, setItemName] = useState<string | undefined>()
  const [dateFrom, setDateFrom] = useState(() => getDefaultDateRange().from)
  const [dateTo, setDateTo] = useState(() => getDefaultDateRange().to)
  const [filterModalOpen, setFilterModalOpen] = useState(false)
  const [mobileSearchInput, setMobileSearchInput] = useState(search ?? '')
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const mobileFilterRef = useRef<HTMLDivElement>(null)
  const mobileDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [receiptModalOpen, setReceiptModalOpen] = useState(false)
  const [selectedRow, setSelectedRow] = useState<PaymentHistoryRow | null>(null)

  const { data: bookings = [], isLoading: bookingsLoading, isFetching: bookingsFetching } = usePaymentHistoryAll(shopId)
  const { data: memberships = [], isLoading: membershipsLoading, isFetching: membershipsFetching } = useAllCustomerMemberships(userId)
  const { data: subscriptions = [], isLoading: subscriptionsLoading, isFetching: subscriptionsFetching } = useAllCustomerSubscriptions(userId)
  // 선결제 충전 집계는 OWNER/MANAGER만 조회 가능(매장 전체 입금 흐름이라 민감 정보로 취급) —
  // STAFF는 이 쿼리 자체를 끄고 빈 배열로 둠(불필요한 403 방지, 대시보드와 같은 원칙)
  const { data: creditTopUps = [], isLoading: creditLoading, isFetching: creditFetching } =
    useAllCreditTopUps(role === 'STAFF' ? '' : userId)

  const isLoading = bookingsLoading || membershipsLoading || subscriptionsLoading || creditLoading
  const isFetching = bookingsFetching || membershipsFetching || subscriptionsFetching || creditFetching

  // 정기구독 현황 응답은 서비스 항목 하나당 한 줄로 평탄화돼 있어서, 구독 하나의 구매 기록은
  // subscription_id가 같은 첫 줄만 남기고 나머지는 걸러냄(안 그러면 같은 결제가 항목 수만큼 중복됨)
  const rows = useMemo<PaymentHistoryRow[]>(() => {
    const seenSubscriptionIds = new Set<string>()
    const subRows: PaymentHistoryRow[] = []
    for (const s of subscriptions) {
      if (seenSubscriptionIds.has(s.subscription_id)) continue
      seenSubscriptionIds.add(s.subscription_id)
      subRows.push(subscriptionToRow(s))
    }
    const all = [
      ...bookings.map(bookingToRow),
      ...memberships.map(membershipToRow),
      ...subRows,
      ...creditTopUps.map(creditTopUpToRow),
    ]
    return mergeByCheckoutId(all).sort((a, b) => new Date(b.sortTime).getTime() - new Date(a.sortTime).getTime())
  }, [bookings, memberships, subscriptions, creditTopUps])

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
    setItemName(undefined)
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
        if (receiptModalOpen) return
        e.preventDefault()
        if (!isMobile) setFilterModalOpen(true)
        return
      }
      if (e.key === 'Backspace' && !filterModalOpen && !receiptModalOpen && !isTyping) {
        resetFilter()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [filterModalOpen, receiptModalOpen, isMobile])

  const defaultDateRange = getDefaultDateRange()
  const hasFilter = search !== undefined || status !== undefined || itemName !== undefined
    || dateFrom !== defaultDateRange.from || dateTo !== defaultDateRange.to

  const filtered = useMemo(() => {
    let result = rows
    if (search) {
      const q = search.toLowerCase()
      result = result.filter(
        (r) => r.customerName.toLowerCase().includes(q) || r.customerPhone.includes(search.trim())
      )
    }
    if (status !== undefined) {
      result = result.filter((r) => r.statusLabel === status)
    }
    if (itemName) {
      const q = itemName.toLowerCase()
      result = result.filter((r) => r.itemName.toLowerCase().includes(q))
    }
    if (dateFrom) {
      result = result.filter((r) => r.sortTime.slice(0, 10) >= dateFrom)
    }
    if (dateTo) {
      result = result.filter((r) => r.sortTime.slice(0, 10) <= dateTo)
    }
    return result
  }, [rows, search, status, itemName, dateFrom, dateTo])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageItems = useMemo(
    () => filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [filtered, page]
  )

  const openReceipt = (row: PaymentHistoryRow) => {
    setSelectedRow(row)
    setReceiptModalOpen(true)
  }

  const colDefs: ColDef<PaymentHistoryRow>[] = [
    {
      headerName: '#',
      width: 56,
      pinned: 'left',
      resizable: false,
      sortable: false,
      valueGetter: (p) => (p.node?.rowIndex ?? 0) + 1 + page * PAGE_SIZE,
    },
    {
      field: 'receiptNumber',
      headerName: '수납번호',
      width: 130,
      valueFormatter: (p) => p.value || '-',
    },
    { field: 'customerName', headerName: '고객명', width: 110 },
    { field: 'customerPhone', headerName: '연락처', width: 130, valueFormatter: (p) => formatPhoneNumber(p.value) },
    { field: 'timeLabel', headerName: '일시', width: 190, flex: 1 },
    {
      headerName: '카드',
      width: 90,
      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end' },
      valueGetter: (p) => p.data?.card ?? 0,
      valueFormatter: (p) => formatAmount(p.value),
    },
    {
      headerName: '현금',
      width: 90,
      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end' },
      valueGetter: (p) => p.data?.cash ?? 0,
      valueFormatter: (p) => formatAmount(p.value),
    },
    {
      headerName: '계좌이체',
      width: 100,
      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end' },
      valueGetter: (p) => p.data?.transfer ?? 0,
      valueFormatter: (p) => formatAmount(p.value),
    },
    {
      headerName: '선결제',
      width: 90,
      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end' },
      valueGetter: (p) => p.data?.credit ?? 0,
      valueFormatter: (p) => formatAmount(p.value),
    },
    {
      headerName: '회원권',
      width: 90,
      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end' },
      valueGetter: (p) => p.data?.membershipAmount ?? 0,
      valueFormatter: (p) => formatAmount(p.value),
    },
    {
      headerName: '구독',
      width: 90,
      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end' },
      valueGetter: (p) => p.data?.subscriptionAmount ?? 0,
      valueFormatter: (p) => formatAmount(p.value),
    },
    {
      field: 'discount',
      headerName: '할인액',
      width: 100,
      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end' },
      valueFormatter: (p) => formatAmount(p.value),
    },
    {
      headerName: '상태',
      width: 100,
      cellRenderer: (p: { data?: PaymentHistoryRow }) => {
        if (!p.data) return null
        return <StatusBadge label={p.data.statusLabel} variant={p.data.statusVariant} />
      },
    },
    {
      headerName: '',
      width: 70,
      resizable: false,
      cellRenderer: (p: { data?: PaymentHistoryRow }) => (
        <button className={styles.detailBtn} onClick={() => p.data && openReceipt(p.data)}>
          <MdSearch size={16} />
        </button>
      ),
    },
  ]

  if (isLoading && !rows.length) {
    return <div className={styles.pageLoader}><Spinner /></div>
  }

  return (
    <div className={styles.page}>
      <AdminPageHeader
        title="수납 이력"
        subtitle={
          dateFrom && dateTo
            ? `${formatDateLong(dateFrom)} ~ ${formatDateLong(dateTo)}에 총 ${filtered.length}건의 결제 기록이 있습니다`
            : `총 ${filtered.length}건의 결제 기록이 있습니다`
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
              className={`${styles.mobileExpandToggle} ${
                status !== undefined || itemName !== undefined ||
                dateFrom !== defaultDateRange.from || dateTo !== defaultDateRange.to
                  ? styles.mobileExpandToggleActive : ''
              }`}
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
                <span className={styles.mobileExpandLabel}>항목명</span>
                <input
                  className={styles.mobileNameInput}
                  placeholder="서비스/회원권/구독 이름으로 검색..."
                  value={itemName ?? ''}
                  onChange={(e) => { setItemName(e.target.value.trim() || undefined); setPage(0) }}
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
        {pageItems.map((r) => (
          <div key={r.id} className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.cardLeft}>
                <span className={styles.cardName}>{r.customerName}</span>
                <StatusBadge label={r.statusLabel} variant={r.statusVariant} />
              </div>
              <button className={styles.detailBtn} onClick={() => openReceipt(r)}>
                <MdSearch size={16} />
              </button>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>연락처</span>
                <span className={styles.cardValue}>{formatPhoneNumber(r.customerPhone)}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>수납번호</span>
                <span className={styles.cardValue}>{r.receiptNumber || '-'}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>일시</span>
                <span className={styles.cardValue}>{r.timeLabel}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>카드</span>
                <span className={styles.cardValue}>{formatAmount(r.card)}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>현금</span>
                <span className={styles.cardValue}>{formatAmount(r.cash)}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>계좌이체</span>
                <span className={styles.cardValue}>{formatAmount(r.transfer)}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>선결제</span>
                <span className={styles.cardValue}>{formatAmount(r.credit)}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>회원권</span>
                <span className={styles.cardValue}>{formatAmount(r.membershipAmount)}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>구독</span>
                <span className={styles.cardValue}>{formatAmount(r.subscriptionAmount)}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>할인액</span>
                <span className={styles.cardValue}>{formatAmount(r.discount)}</span>
              </div>
            </div>
          </div>
        ))}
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
              onChange: (v) => { setStatus(v as StatusKey | undefined); setPage(0) },
            },
            {
              label: '항목명',
              value: itemName,
              type: 'text',
              textPlaceholder: '서비스/회원권/구독 이름으로 검색...',
              onChange: (v) => { setItemName(v as string | undefined); setPage(0) },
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
        onSelectSubRow={setSelectedRow}
      />
    </div>
  )
}
