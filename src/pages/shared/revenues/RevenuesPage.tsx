import { type ColDef } from 'ag-grid-community'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import {
  MdFilterList,
  MdKeyboardArrowDown,
  MdKeyboardArrowUp,
  MdTableRows,
  MdUnfoldLess,
  MdUnfoldMore,
  MdViewAgenda,
} from 'react-icons/md'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import { useRevenues } from '../../../features/revenues/api/useRevenues.ts'
import type { Revenue } from '../../../features/revenues/types.ts'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import { getPageState, savePageState } from '../../../store/pageStateStore.ts'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import styles from './RevenuesPage.module.css'

const paymentMethodLabel: Record<Revenue['payment_method'], string> = {
  cash: '현금',
  card: '카드',
  transfer: '계좌이체',
  unpaid: '미수금',
}

const staffOptions = ['전체', '김매니저', '이스태프']
const serviceOptions = ['전체', '커트', '염색', '파마']
const paymentOptions = ['전체', '현금', '카드', '계좌이체', '미수금']

function formatPrice(amount: number) {
  return `₩${amount.toLocaleString()}`
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function getThisMonthRange() {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), 1)
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0)
  return {
    start: start.toISOString().split('T')[0],
    end: end.toISOString().split('T')[0],
  }
}

type PcView = 'table' | 'group'

type RevenuesPageState = { dateFrom: string; dateTo: string; staffFilter: string; serviceFilter: string; paymentFilter: string; pcView: PcView }

export default function RevenuesPage() {
  const location = useLocation()
  const fromPin = (location.state as { fromPin?: boolean } | null)?.fromPin === true
  const saved = fromPin ? getPageState<RevenuesPageState>(location.pathname) : undefined

  const { user } = useAuthStore()
  const shopId = (user ? getActiveShop(user)?.shop_id : undefined) ?? ''
  const { start, end } = getThisMonthRange()
  const [dateFrom, setDateFrom] = useState(saved?.dateFrom ?? start)
  const [dateTo, setDateTo] = useState(saved?.dateTo ?? end)
  const [staffFilter, setStaffFilter] = useState(saved?.staffFilter ?? '전체')
  const [serviceFilter, setServiceFilter] = useState(saved?.serviceFilter ?? '전체')
  const [paymentFilter, setPaymentFilter] = useState(saved?.paymentFilter ?? '전체')
  const [showFilter, setShowFilter] = useState(false)
  const [pcView, setPcView] = useState<PcView>(saved?.pcView ?? 'table')
  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set())
  const [allExpanded, setAllExpanded] = useState(false)

  useEffect(() => {
    savePageState(location.pathname, { dateFrom, dateTo, staffFilter, serviceFilter, paymentFilter, pcView })
  }, [dateFrom, dateTo, staffFilter, serviceFilter, paymentFilter, pcView, location.pathname])

  const { data: revenues = [], isLoading } = useRevenues(
    shopId,
    dateFrom,
    dateTo
  )

  const handleReset = () => {
    setDateFrom(start)
    setDateTo(end)
    setStaffFilter('전체')
    setServiceFilter('전체')
    setPaymentFilter('전체')
  }

  const filtered = revenues.filter((r) => {
    if (staffFilter !== '전체' && r.staff_name !== staffFilter) return false
    if (serviceFilter !== '전체' && r.service_name !== serviceFilter)
      return false
    if (
      paymentFilter !== '전체' &&
      paymentMethodLabel[r.payment_method] !== paymentFilter
    )
      return false
    return true
  })

  const grouped = filtered.reduce<Record<string, Revenue[]>>((acc, r) => {
    if (!acc[r.date]) acc[r.date] = []
    acc[r.date].push(r)
    return acc
  }, {})

  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a))

  const totalAmount = filtered
    .filter((r) => r.type === 'payment')
    .reduce((sum, r) => sum + r.amount, 0)
  const refundAmount = filtered
    .filter((r) => r.type === 'refund')
    .reduce((sum, r) => sum + r.amount, 0)
  const netAmount = totalAmount - refundAmount
  const totalCount = filtered.filter((r) => r.type === 'payment').length

  const toggleDate = (date: string) => {
    setExpandedDates((prev) => {
      const next = new Set(prev)
      if (next.has(date)) next.delete(date)
      else next.add(date)
      return next
    })
  }

  const handleToggleAll = () => {
    if (allExpanded) {
      setExpandedDates(new Set())
    } else {
      setExpandedDates(new Set(sortedDates))
    }
    setAllExpanded(!allExpanded)
  }

  const isExpanded = (date: string) => expandedDates.has(date)

  // AG Grid 컬럼
  const colDefs: ColDef<Revenue>[] = [
    {
      field: 'date',
      headerName: '날짜',
      flex: 1,
      valueFormatter: (p) => new Date(p.value).toLocaleDateString('ko-KR'),
    },
    { field: 'customer_name', headerName: '고객', flex: 1 },
    { field: 'service_name', headerName: '서비스', flex: 1 },
    { field: 'staff_name', headerName: '시술자', flex: 1 },
    {
      field: 'payment_method',
      headerName: '결제',
      flex: 1,
      valueFormatter: (p) =>
        paymentMethodLabel[p.value as Revenue['payment_method']],
    },
    {
      field: 'amount',
      headerName: '금액',
      flex: 1,
      cellRenderer: (p: { data: Revenue }) => (
        <div className={styles.amountCell}>
          {p.data.type === 'refund' && (
            <span className={styles.refundBadge}>환불</span>
          )}
          <span className={p.data.type === 'refund' ? styles.refundAmount : ''}>
            {p.data.type === 'refund' ? '-' : ''}
            {formatPrice(p.data.amount)}
          </span>
        </div>
      ),
    },
  ]

  // 그룹 뷰 공통 컴포넌트
  const GroupView = () => (
    <div className={styles.groupList}>
      {sortedDates.length === 0 ? (
        <p className={styles.empty}>매출 내역이 없습니다</p>
      ) : (
        sortedDates.map((date) => {
          const items = grouped[date]
          const dayTotal = items
            .filter((r) => r.type === 'payment')
            .reduce((s, r) => s + r.amount, 0)
          const expanded = isExpanded(date)

          return (
            <div key={date} className={styles.dateGroup}>
              <button
                className={styles.dateHeader}
                onClick={() => toggleDate(date)}
              >
                <div className={styles.dateHeaderLeft}>
                  <span className={styles.dateText}>{formatDate(date)}</span>
                  <span className={styles.dateCount}>{items.length}건</span>
                </div>
                <div className={styles.dateHeaderRight}>
                  <span className={styles.dateTotalAmount}>
                    {formatPrice(dayTotal)}
                  </span>
                  {expanded ? (
                    <MdKeyboardArrowUp size={18} />
                  ) : (
                    <MdKeyboardArrowDown size={18} />
                  )}
                </div>
              </button>

              {expanded && (
                <div className={styles.dateItems}>
                  {items.map((r) => (
                    <div
                      key={r.revenue_id}
                      className={`${styles.revenueItem} ${r.type === 'refund' ? styles.refundItem : ''}`}
                    >
                      <div className={styles.itemLeft}>
                        <span className={styles.itemCustomer}>
                          {r.customer_name}
                        </span>
                        <span className={styles.itemMeta}>
                          {r.service_name} · {r.staff_name} ·{' '}
                          {paymentMethodLabel[r.payment_method]}
                        </span>
                      </div>
                      <div className={styles.itemRight}>
                        <span
                          className={`${styles.itemAmount} ${r.type === 'refund' ? styles.refundAmount : ''}`}
                        >
                          {r.type === 'refund' ? '-' : ''}
                          {formatPrice(r.amount)}
                        </span>
                        {r.type === 'refund' && (
                          <span className={styles.refundBadge}>환불</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })
      )}
    </div>
  )

  if (isLoading) {
    return <div className={styles.pageLoader}>
      <Spinner />
    </div>
  }

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>매출</h1>
          <p className={styles.subtitle}>매장 매출 내역을 조회합니다</p>
        </div>
        <button
          className={`${styles.filterToggleBtn} ${showFilter ? styles.filterToggleBtnActive : ''}`}
          onClick={() => setShowFilter(!showFilter)}
        >
          <MdFilterList size={18} />
          필터
        </button>
      </div>

      {/* 필터 */}
      {showFilter && (
        <div className={styles.filterWrap}>
          <div className={styles.filterHeader}>
            <span className={styles.filterTitle}>필터</span>
            <button className={styles.filterResetBtn} onClick={handleReset}>
              초기화
            </button>
          </div>
          <div className={styles.filterRow}>
            <div className={styles.filterField}>
              <label className={styles.filterLabel}>시작일</label>
              <input
                className={styles.filterInput}
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </div>
            <div className={styles.filterField}>
              <label className={styles.filterLabel}>종료일</label>
              <input
                className={styles.filterInput}
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </div>
          </div>
          <div className={styles.filterRow}>
            <div className={styles.filterField}>
              <label className={styles.filterLabel}>스태프</label>
              <select
                className={styles.filterInput}
                value={staffFilter}
                onChange={(e) => setStaffFilter(e.target.value)}
              >
                {staffOptions.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </div>
            <div className={styles.filterField}>
              <label className={styles.filterLabel}>서비스</label>
              <select
                className={styles.filterInput}
                value={serviceFilter}
                onChange={(e) => setServiceFilter(e.target.value)}
              >
                {serviceOptions.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </div>
            <div className={styles.filterField}>
              <label className={styles.filterLabel}>결제 방법</label>
              <select
                className={styles.filterInput}
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
              >
                {paymentOptions.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* 요약 카드 */}
      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>총 매출</span>
          <span className={styles.summaryValue}>
            {formatPrice(totalAmount)}
          </span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>환불</span>
          <span className={`${styles.summaryValue} ${styles.refundValue}`}>
            {formatPrice(refundAmount)}
          </span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>순 매출</span>
          <span className={`${styles.summaryValue} ${styles.netValue}`}>
            {formatPrice(netAmount)}
          </span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>건수</span>
          <span className={styles.summaryValue}>{totalCount}건</span>
        </div>
      </div>

      {/* PC 뷰 토글 */}
      <div className={styles.pcViewBar}>
        <div className={styles.pcViewToggle}>
          <button
            className={`${styles.pcViewBtn} ${pcView === 'table' ? styles.pcViewBtnActive : ''}`}
            onClick={() => setPcView('table')}
          >
            <MdTableRows size={16} />
            테이블
          </button>
          <button
            className={`${styles.pcViewBtn} ${pcView === 'group' ? styles.pcViewBtnActive : ''}`}
            onClick={() => setPcView('group')}
          >
            <MdViewAgenda size={16} />
            그룹
          </button>
        </div>
        {pcView === 'group' && (
          <button className={styles.expandAllBtn} onClick={handleToggleAll}>
            {allExpanded ? (
              <MdUnfoldLess size={16} />
            ) : (
              <MdUnfoldMore size={16} />
            )}
            {allExpanded ? '전체 접기' : '전체 펼치기'}
          </button>
        )}
      </div>

      {/* PC: 테이블 뷰 */}
      {pcView === 'table' && (
        <div className={styles.pcOnly}>
          <DataGrid rowData={filtered} columnDefs={colDefs} pagination />
        </div>
      )}

      {/* PC: 그룹 뷰 */}
      {pcView === 'group' && (
        <div className={styles.pcOnly}>
          <GroupView />
        </div>
      )}

      {/* 모바일 */}
      <div className={styles.mobileOnly}>
        <div className={styles.mobileBar}>
          <button className={styles.expandAllBtn} onClick={handleToggleAll}>
            {allExpanded ? (
              <MdUnfoldLess size={16} />
            ) : (
              <MdUnfoldMore size={16} />
            )}
            {allExpanded ? '전체 접기' : '전체 펼치기'}
          </button>
        </div>
        <GroupView />
      </div>
    </div>
  )
}
