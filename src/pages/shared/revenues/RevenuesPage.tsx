import {
  AllCommunityModule,
  ModuleRegistry,
  type ColDef,
  type GridReadyEvent,
} from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import { useRef, useState } from 'react'
import {
  MdFilterList,
  MdKeyboardArrowDown,
  MdKeyboardArrowUp,
  MdTableRows,
  MdUnfoldLess,
  MdUnfoldMore,
  MdViewAgenda,
} from 'react-icons/md'
import { useAgTheme } from '../../../utils/agTheme.ts'
import styles from './RevenuesPage.module.css'

ModuleRegistry.registerModules([AllCommunityModule])

export interface Revenue {
  revenue_id: string
  date: string
  customer_name: string
  service_name: string
  staff_name: string
  amount: number
  payment_method: 'cash' | 'card' | 'transfer' | 'unpaid'
  type: 'payment' | 'refund'
}

const paymentMethodLabel: Record<Revenue['payment_method'], string> = {
  cash: '현금',
  card: '카드',
  transfer: '계좌이체',
  unpaid: '미수금',
}

const dummyRevenues: Revenue[] = [
  {
    revenue_id: '1',
    date: '2026-05-10',
    customer_name: '김민지',
    service_name: '커트',
    staff_name: '김매니저',
    amount: 30000,
    payment_method: 'card',
    type: 'payment',
  },
  {
    revenue_id: '2',
    date: '2026-05-10',
    customer_name: '이수진',
    service_name: '염색',
    staff_name: '이스태프',
    amount: 80000,
    payment_method: 'cash',
    type: 'payment',
  },
  {
    revenue_id: '3',
    date: '2026-05-10',
    customer_name: '박지현',
    service_name: '파마',
    staff_name: '김매니저',
    amount: 100000,
    payment_method: 'card',
    type: 'payment',
  },
  {
    revenue_id: '4',
    date: '2026-05-09',
    customer_name: '홍길동',
    service_name: '커트',
    staff_name: '이스태프',
    amount: 30000,
    payment_method: 'transfer',
    type: 'payment',
  },
  {
    revenue_id: '5',
    date: '2026-05-09',
    customer_name: '최지원',
    service_name: '염색',
    staff_name: '김매니저',
    amount: 80000,
    payment_method: 'card',
    type: 'payment',
  },
  {
    revenue_id: '6',
    date: '2026-05-08',
    customer_name: '이수진',
    service_name: '커트',
    staff_name: '이스태프',
    amount: 30000,
    payment_method: 'cash',
    type: 'refund',
  },
  {
    revenue_id: '7',
    date: '2026-05-21',
    customer_name: '김고은',
    service_name: '커트',
    staff_name: '김매니저',
    amount: 20000,
    payment_method: 'unpaid',
    type: 'payment', // TODO 미수금은 타입필요??? 미수금은 - 처리???? 그리고 따로 미수금 합계들도 필요할듯
  },
]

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

export default function RevenuesPage() {
  const agTheme = useAgTheme()
  const gridRef = useRef<AgGridReact>(null)
  const { start, end } = getThisMonthRange()
  const [dateFrom, setDateFrom] = useState(start)
  const [dateTo, setDateTo] = useState(end)
  const [staffFilter, setStaffFilter] = useState('전체')
  const [serviceFilter, setServiceFilter] = useState('전체')
  const [paymentFilter, setPaymentFilter] = useState('전체')
  const [showFilter, setShowFilter] = useState(false)
  const [pcView, setPcView] = useState<PcView>('table')
  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set())
  const [allExpanded, setAllExpanded] = useState(false)

  const handleReset = () => {
    setDateFrom(start)
    setDateTo(end)
    setStaffFilter('전체')
    setServiceFilter('전체')
    setPaymentFilter('전체')
  }

  const filtered = dummyRevenues.filter((r) => {
    if (r.date < dateFrom || r.date > dateTo) return false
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
    { field: 'staff_name', headerName: '담당', flex: 1 },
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

  const onGridReady = (e: GridReadyEvent) => e.api.sizeColumnsToFit()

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
          <div className={styles.gridWrap}>
            <AgGridReact
              ref={gridRef}
              rowData={filtered}
              columnDefs={colDefs}
              onGridReady={onGridReady}
              domLayout="autoHeight"
              theme={agTheme}
              suppressRowClickSelection
            />
          </div>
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
