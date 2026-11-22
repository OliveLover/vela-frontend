import type { ColDef } from 'ag-grid-community'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MdClose, MdKeyboardArrowDown, MdPhotoCamera, MdSearch } from 'react-icons/md'
import AdminPageHeader from '../../../components/admin/AdminPageHeader.tsx'
import FilterPanel from '../../../components/admin/FilterPanel.tsx'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import Pagination from '../../../components/ui/pagination/Pagination.tsx'
import BookingPhotosModal from './BookingPhotosModal.tsx'
import { useBookingHistory } from '../../../features/bookings/api/useBookings.ts'
import { statusLabel } from '../../../features/bookings/constants.ts'
import type { Booking, BookingStatus } from '../../../features/bookings/types.ts'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import { getDefaultDateRange } from '../../../utils/dateRange.ts'
import { formatDateLong, formatPhoneNumber } from '../../../utils/format.ts'
import { roleLabel } from '../../../utils/roleLabel.ts'
import { useUIStore } from '../../../store/uiStore.ts'
import styles from './BookingHistoryPage.module.css'

const PAGE_SIZE = 15

const STATUS_OPTIONS: { label: string; value: BookingStatus | undefined }[] = [
  { label: '전체', value: undefined },
  ...(['confirmed', 'in_progress', 'paid', 'unpaid', 'cancelled', 'noshow'] as BookingStatus[]).map((s) => ({
    label: statusLabel[s],
    value: s,
  })),
]

const statusVariant: Record<BookingStatus, 'info' | 'teal' | 'success' | 'warning' | 'neutral' | 'danger'> = {
  confirmed: 'info',
  in_progress: 'teal',
  paid: 'success',
  unpaid: 'warning',
  cancelled: 'neutral',
  noshow: 'danger',
  refunded: 'danger',
}

const genderLabel: Record<string, string> = { MALE: '남성', FEMALE: '여성' }

const roleVariant: Record<string, 'info' | 'teal' | 'neutral'> = {
  OWNER: 'info',
  MANAGER: 'teal',
  STAFF: 'neutral',
}

function formatDateTime(b: Booking): string {
  return `${new Date(b.date).toLocaleDateString('ko-KR')} ${b.start_time}`
}

function formatBirthDate(date?: string): string {
  if (!date) return '-'
  return new Date(date).toLocaleDateString('ko-KR')
}


export default function BookingHistoryPage() {
  const { user } = useAuthStore()
  const shopId = (user ? getActiveShop(user)?.shop_id : undefined) ?? ''
  const isMobile = useIsMobile(1279)
  const isTrulyMobile = useIsMobile(767)
  const { sidebarOpen } = useUIStore()

  const [page, setPage] = useState(0)
  // 기본 검색은 고객명 또는 연락처(동명이인이 많아서 가장 자주 쓸 조합) — 서비스명/담당자/
  // 생년월일은 추가 버블로 분리
  const [search, setSearch] = useState<string | undefined>()
  const [status, setStatus] = useState<BookingStatus | undefined>()
  const [serviceName, setServiceName] = useState<string | undefined>()
  const [staffName, setStaffName] = useState<string | undefined>()
  const [customerBirthDate, setCustomerBirthDate] = useState<string | undefined>()
  const [dateFrom, setDateFrom] = useState(() => getDefaultDateRange().from)
  const [dateTo, setDateTo] = useState(() => getDefaultDateRange().to)
  const [filterModalOpen, setFilterModalOpen] = useState(false)
  const [photosModalOpen, setPhotosModalOpen] = useState(false)
  const [photosBooking, setPhotosBooking] = useState<Booking | null>(null)
  const openPhotos = (b: Booking) => {
    setPhotosBooking(b)
    setPhotosModalOpen(true)
  }
  const [mobileSearchInput, setMobileSearchInput] = useState(search ?? '')
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const mobileFilterRef = useRef<HTMLDivElement>(null)
  const mobileDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const { data: bookings = [], isLoading, isFetching } = useBookingHistory(shopId)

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
    setServiceName(undefined)
    setStaffName(undefined)
    setCustomerBirthDate(undefined)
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
    search !== undefined ||
    status !== undefined ||
    serviceName !== undefined ||
    staffName !== undefined ||
    customerBirthDate !== undefined ||
    dateFrom !== defaultDateRange.from ||
    dateTo !== defaultDateRange.to

  const filtered = useMemo(() => {
    let result = bookings
    if (search) {
      const q = search.toLowerCase()
      result = result.filter(
        (b) => b.customer_name.toLowerCase().includes(q) || b.customer_phone.includes(search.trim())
      )
    }
    if (status !== undefined) {
      result = result.filter((b) => b.status === status)
    }
    if (serviceName) {
      const q = serviceName.toLowerCase()
      result = result.filter((b) => b.service_name.toLowerCase().includes(q))
    }
    if (staffName) {
      const q = staffName.toLowerCase()
      result = result.filter((b) => b.staff_name.toLowerCase().includes(q))
    }
    if (customerBirthDate) {
      result = result.filter((b) => (b.customer_birth_date ?? '').includes(customerBirthDate))
    }
    if (dateFrom) {
      result = result.filter((b) => b.date >= dateFrom)
    }
    if (dateTo) {
      result = result.filter((b) => b.date <= dateTo)
    }
    return result
  }, [bookings, search, status, serviceName, staffName, customerBirthDate, dateFrom, dateTo])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageItems = useMemo(
    () => filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [filtered, page]
  )

  const colDefs: ColDef<Booking>[] = [
    {
      headerName: '#',
      width: 56,
      pinned: 'left',
      resizable: false,
      sortable: false,
      valueGetter: (p) => (p.node?.rowIndex ?? 0) + 1 + page * PAGE_SIZE,
    },
    {
      field: 'booking_number',
      headerName: '예약번호',
      width: 130,
      valueFormatter: (p) => p.value || '-',
    },
    { field: 'customer_name', headerName: '고객명', width: 150 },
    {
      headerName: '생년월일',
      width: 110,
      valueGetter: (p) => (p.data ? formatBirthDate(p.data.customer_birth_date) : ''),
    },
    {
      headerName: '성별',
      width: 90,
      cellRenderer: (p: { data?: Booking }) => {
        const g = p.data?.customer_gender
        if (!g) return <span>-</span>
        return <StatusBadge label={genderLabel[g] ?? g} variant={g === 'MALE' ? 'info' : 'danger'} />
      },
    },
    { field: 'customer_phone', headerName: '연락처', width: 130, valueFormatter: (p) => formatPhoneNumber(p.value) },
    { field: 'service_name', headerName: '서비스명', flex: 1 },
    {
      headerName: '직급',
      width: 90,
      cellRenderer: (p: { data?: Booking }) => {
        const role = p.data?.staff_role
        if (!p.data?.staff_name || !role) return <span>-</span>
        return <StatusBadge label={roleLabel[role] ?? role} variant={roleVariant[role] ?? 'neutral'} />
      },
    },
    {
      field: 'staff_name',
      headerName: '담당직원',
      width: 100,
      valueFormatter: (p) => p.value || '-',
    },
    {
      headerName: '예약 일시',
      width: 160,
      valueGetter: (p) => (p.data ? formatDateTime(p.data) : ''),
    },
    {
      headerName: '상태',
      width: 100,
      cellRenderer: (p: { data?: Booking }) => {
        if (!p.data) return null
        return <StatusBadge label={statusLabel[p.data.status]} variant={statusVariant[p.data.status]} />
      },
    },
    {
      field: 'created_by_name',
      headerName: '접수자',
      width: 100,
      valueFormatter: (p) => p.value || '-',
    },
    {
      field: 'updated_by_name',
      headerName: '변경자',
      width: 100,
      valueFormatter: (p) => p.value || '-',
    },
    {
      headerName: '',
      width: 60,
      resizable: false,
      sortable: false,
      cellRenderer: (p: { data?: Booking }) => (
        <button className={styles.photoBtn} onClick={() => p.data && openPhotos(p.data)}>
          <MdPhotoCamera size={16} />
        </button>
      ),
    },
  ]

  if (isLoading && !bookings.length) {
    return <div className={styles.pageLoader}><Spinner /></div>
  }

  return (
    <div className={styles.page}>
      <AdminPageHeader
        title="예약 이력"
        subtitle={
          dateFrom && dateTo
            ? `${formatDateLong(dateFrom)} ~ ${formatDateLong(dateTo)}에 총 ${filtered.length}건의 예약 기록이 있습니다`
            : `총 ${filtered.length}건의 예약 기록이 있습니다`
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
                status !== undefined || serviceName !== undefined || staffName !== undefined ||
                customerBirthDate !== undefined ||
                dateFrom !== defaultDateRange.from || dateTo !== defaultDateRange.to
                  ? styles.mobileExpandToggleActive
                  : ''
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
                <span className={styles.mobileExpandLabel}>서비스명</span>
                <input
                  className={styles.mobileNameInput}
                  placeholder="서비스명으로 검색..."
                  value={serviceName ?? ''}
                  onChange={(e) => { setServiceName(e.target.value.trim() || undefined); setPage(0) }}
                />
              </div>
              <div className={styles.mobileExpandRow}>
                <span className={styles.mobileExpandLabel}>담당자</span>
                <input
                  className={styles.mobileNameInput}
                  placeholder="담당자 이름으로 검색..."
                  value={staffName ?? ''}
                  onChange={(e) => { setStaffName(e.target.value.trim() || undefined); setPage(0) }}
                />
              </div>
              <div className={styles.mobileExpandRow}>
                <span className={styles.mobileExpandLabel}>생년월일</span>
                <input
                  className={styles.mobileNameInput}
                  placeholder="예: 1990-05"
                  value={customerBirthDate ?? ''}
                  onChange={(e) => { setCustomerBirthDate(e.target.value.trim() || undefined); setPage(0) }}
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
        {pageItems.map((b) => (
          <div key={b.booking_id} className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.cardLeft}>
                <span className={styles.cardName}>{b.customer_name}</span>
                <StatusBadge label={statusLabel[b.status]} variant={statusVariant[b.status]} />
              </div>
              <button className={styles.photoBtn} onClick={() => openPhotos(b)}>
                <MdPhotoCamera size={18} />
              </button>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>예약번호</span>
                <span className={styles.cardValue}>{b.booking_number || '-'}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>생년월일</span>
                <span className={styles.cardValue}>{formatBirthDate(b.customer_birth_date)}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>성별</span>
                {b.customer_gender ? (
                  <StatusBadge
                    label={genderLabel[b.customer_gender] ?? b.customer_gender}
                    variant={b.customer_gender === 'MALE' ? 'info' : 'danger'}
                  />
                ) : (
                  <span className={styles.cardValue}>-</span>
                )}
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>연락처</span>
                <span className={styles.cardValue}>{formatPhoneNumber(b.customer_phone)}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>서비스명</span>
                <span className={styles.cardValue}>{b.service_name}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>직급</span>
                {b.staff_name && b.staff_role ? (
                  <StatusBadge label={roleLabel[b.staff_role] ?? b.staff_role} variant={roleVariant[b.staff_role] ?? 'neutral'} />
                ) : (
                  <span className={styles.cardValue}>-</span>
                )}
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>담당직원</span>
                <span className={styles.cardValue}>{b.staff_name || '-'}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>예약 일시</span>
                <span className={styles.cardValue}>{formatDateTime(b)}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>접수자</span>
                <span className={styles.cardValue}>{b.created_by_name || '-'}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>변경자</span>
                <span className={styles.cardValue}>{b.updated_by_name || '-'}</span>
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
              onChange: (v) => { setStatus(v as BookingStatus | undefined); setPage(0) },
            },
            {
              label: '서비스명',
              value: serviceName,
              type: 'text',
              textPlaceholder: '서비스명으로 검색...',
              onChange: (v) => { setServiceName(v as string | undefined); setPage(0) },
            },
            {
              label: '담당자',
              value: staffName,
              type: 'text',
              textPlaceholder: '담당자 이름으로 검색...',
              onChange: (v) => { setStaffName(v as string | undefined); setPage(0) },
            },
            {
              label: '생년월일',
              value: customerBirthDate,
              type: 'text',
              textPlaceholder: '예: 1990-05',
              onChange: (v) => { setCustomerBirthDate(v as string | undefined); setPage(0) },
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

      <BookingPhotosModal
        isOpen={photosModalOpen}
        onClose={() => {
          setPhotosModalOpen(false)
          setPhotosBooking(null)
        }}
        groupId={photosBooking?.booking_group_id ?? photosBooking?.booking_id}
        customerId={photosBooking?.customer_id ?? ''}
        customerName={photosBooking?.customer_name ?? ''}
      />
    </div>
  )
}
