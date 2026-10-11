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
import { statusLabel as bookingStatusLabel } from '../../../features/bookings/constants.ts'
import type { Booking } from '../../../features/bookings/types.ts'
import { useAllCustomerMemberships } from '../../../features/memberships/api/useMemberships.ts'
import type { CustomerMembershipOverview } from '../../../features/memberships/types.ts'
import { useAllCustomerSubscriptions } from '../../../features/subscriptions/api/useSubscriptions.ts'
import type { CustomerSubscriptionOverview } from '../../../features/subscriptions/types.ts'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import { useUIStore } from '../../../store/uiStore.ts'
import PaymentReceiptModal from './PaymentReceiptModal.tsx'
import styles from './PaymentHistoryPage.module.css'

const PAGE_SIZE = 15

type StatusKey = '결제' | '미수금' | '취소' | '노쇼' | '환불'

const STATUS_OPTIONS: { label: string; value: StatusKey | undefined }[] = [
  { label: '전체', value: undefined },
  { label: '결제', value: '결제' },
  { label: '미수금', value: '미수금' },
  { label: '취소', value: '취소' },
  { label: '노쇼', value: '노쇼' },
  { label: '환불', value: '환불' },
]

type BadgeVariant = 'info' | 'teal' | 'success' | 'warning' | 'neutral' | 'danger'

const bookingStatusVariant: Record<string, BadgeVariant> = {
  confirmed: 'info',
  in_progress: 'teal',
  paid: 'success',
  unpaid: 'warning',
  cancelled: 'neutral',
  noshow: 'danger',
  refunded: 'danger',
}

// 예약 결제, 회원권 구매, 정기구독 구매를 한 화면에서 날짜순으로 보여주기 위한 공통 모델
export interface PaymentHistoryRow {
  id: string
  kind: 'booking' | 'membership' | 'subscription'
  // 환불 처리용(2026-10-10) — 'booking' 종류일 때만 있음. isGroupRow면 bookingId는 그룹 안 첫
  // 예약의 id일 뿐이라 환불 대상 식별에 쓸 수 없고, groupId(2026-10-11)로 그룹 전체를 환불함
  bookingId?: string
  isGroupRow?: boolean
  groupId?: string
  customerName: string
  customerPhone: string
  itemName: string
  // 결제 확인을 처음 누른 시점에 발급되는 "YYYYMMDD-순번" 수납번호(2026-10-10) — 예약 건만 있고,
  // 회원권/구독 구매 행은 없음(그 둘은 구매 즉시 확정이라 재수정/영수증 조회 개념이 없음)
  receiptNumber?: string
  // 정렬 기준(ISO) — 예약은 결제 확인 시각, 회원권/구독은 구매일시
  sortTime: string
  timeLabel: string
  card: number
  cash: number
  transfer: number
  credit: number
  membershipAmount: number
  subscriptionAmount: number
  discount: number
  statusLabel: string
  statusVariant: BadgeVariant
  staffName?: string
  note?: string
}

// 수납 이력은 결제 금액이 돈이 실제로 오간 기록이라 0원도 "무료"가 아니라 그대로 보여줘야 함
// (공용 formatPrice는 서비스/상품 가격표용이라 0원을 "무료"로 표시함)
function formatAmount(amount: number): string {
  return amount > 0 ? `${amount.toLocaleString()}원` : '-'
}

// "결제일시"(결제 확인을 누른 시각)는 실제 시술 시점과 다를 수 있어서, 예약 건은 서비스가 실제
// 진행된 시간대(시작~종료)를 보여줌
function formatServiceTime(b: Booking): string {
  return `${new Date(b.date).toLocaleDateString('ko-KR')} ${b.start_time}~${b.end_time}`
}

function formatDateTime(iso: string): string {
  const d = new Date(iso)
  return `${d.toLocaleDateString('ko-KR')} ${d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}`
}

function methodAmount(b: Booking, method: 'card' | 'cash' | 'transfer'): number {
  return (b.payments ?? []).filter((p) => p.method === method).reduce((sum, p) => sum + p.amount, 0)
}

function bookingToRow(b: Booking): PaymentHistoryRow {
  return {
    id: `booking-${b.booking_id}`,
    kind: 'booking',
    bookingId: b.booking_id,
    isGroupRow: b.is_group_row,
    groupId: b.booking_group_id,
    customerName: b.customer_name,
    customerPhone: b.customer_phone,
    itemName: b.service_name,
    receiptNumber: b.receipt_number,
    sortTime: b.paid_at ?? b.date,
    timeLabel: formatServiceTime(b),
    card: methodAmount(b, 'card'),
    cash: methodAmount(b, 'cash'),
    transfer: methodAmount(b, 'transfer'),
    credit: b.credit_delta && b.credit_delta > 0 ? b.credit_delta : 0,
    membershipAmount: b.membership_amount ?? 0,
    subscriptionAmount: b.subscription_amount ?? 0,
    discount: b.discount_amount,
    statusLabel: bookingStatusLabel[b.status],
    statusVariant: bookingStatusVariant[b.status] ?? 'neutral',
    staffName: b.staff_name || undefined,
    note: b.note || undefined,
  }
}

// 회원권/구독은 구매 시 결제수단이 하나로 정해지거나(카드/현금/계좌이체), 나눠 냈으면 null로
// 내려옴(장부 한 줄로는 분할 결제수단을 다 못 담음) — null이면 어느 컬럼에도 못 나눠서 전부 "-"
function singleMethodAmounts(method: string | undefined, amount: number) {
  return {
    card: method === 'card' ? amount : 0,
    cash: method === 'cash' ? amount : 0,
    transfer: method === 'transfer' ? amount : 0,
  }
}

function membershipToRow(m: CustomerMembershipOverview): PaymentHistoryRow {
  return {
    id: `membership-${m.membership_id}`,
    kind: 'membership',
    customerName: m.customer_name,
    customerPhone: m.customer_phone,
    itemName: `${m.name} (회원권)`,
    sortTime: m.purchased_at,
    timeLabel: formatDateTime(m.purchased_at),
    ...singleMethodAmounts(m.payment_method, m.price_paid),
    credit: 0,
    membershipAmount: 0,
    subscriptionAmount: 0,
    discount: 0,
    statusLabel: '구매',
    statusVariant: 'success',
  }
}

function subscriptionToRow(s: CustomerSubscriptionOverview): PaymentHistoryRow {
  return {
    id: `subscription-${s.subscription_id}`,
    kind: 'subscription',
    customerName: s.customer_name,
    customerPhone: s.customer_phone,
    itemName: `${s.name} (정기구독)`,
    sortTime: s.purchased_at,
    timeLabel: formatDateTime(s.purchased_at),
    ...singleMethodAmounts(s.payment_method, s.price_paid),
    credit: 0,
    membershipAmount: 0,
    subscriptionAmount: 0,
    discount: 0,
    statusLabel: '구매',
    statusVariant: 'success',
  }
}

export default function PaymentHistoryPage() {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const shopId = (user ? getActiveShop(user)?.shop_id : undefined) ?? ''
  const isMobile = useIsMobile(1279)
  const isTrulyMobile = useIsMobile(767)
  const { sidebarOpen } = useUIStore()

  const [page, setPage] = useState(0)
  const [search, setSearch] = useState<string | undefined>()
  const [status, setStatus] = useState<StatusKey | undefined>()
  const [itemName, setItemName] = useState<string | undefined>()
  const [filterModalOpen, setFilterModalOpen] = useState(false)
  const [mobileSearchInput, setMobileSearchInput] = useState('')
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const mobileFilterRef = useRef<HTMLDivElement>(null)
  const mobileDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [receiptModalOpen, setReceiptModalOpen] = useState(false)
  const [selectedRow, setSelectedRow] = useState<PaymentHistoryRow | null>(null)

  const { data: bookings = [], isLoading: bookingsLoading, isFetching: bookingsFetching } = usePaymentHistoryAll(shopId)
  const { data: memberships = [], isLoading: membershipsLoading, isFetching: membershipsFetching } = useAllCustomerMemberships(userId)
  const { data: subscriptions = [], isLoading: subscriptionsLoading, isFetching: subscriptionsFetching } = useAllCustomerSubscriptions(userId)

  const isLoading = bookingsLoading || membershipsLoading || subscriptionsLoading
  const isFetching = bookingsFetching || membershipsFetching || subscriptionsFetching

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
    const all = [...bookings.map(bookingToRow), ...memberships.map(membershipToRow), ...subRows]
    return all.sort((a, b) => new Date(b.sortTime).getTime() - new Date(a.sortTime).getTime())
  }, [bookings, memberships, subscriptions])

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
    setMobileSearchInput('')
    setPage(0)
  }

  const hasFilter = search !== undefined || status !== undefined || itemName !== undefined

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
    return result
  }, [rows, search, status, itemName])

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
    { field: 'customerPhone', headerName: '전화번호', width: 130 },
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
        subtitle={`총 ${filtered.length}건의 결제 기록이 있습니다`}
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
              className={`${styles.mobileExpandToggle} ${
                status !== undefined || itemName !== undefined ? styles.mobileExpandToggleActive : ''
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
                <span className={styles.cardLabel}>전화번호</span>
                <span className={styles.cardValue}>{r.customerPhone}</span>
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
          searchPlaceholder="고객명 또는 전화번호로 검색..."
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
