import {
  MdArrowDownward,
  MdArrowUpward,
  MdAttachMoney,
  MdCalendarToday,
  MdPeople,
  MdStar,
  MdWarning,
} from 'react-icons/md'
import styles from './DashboardPage.module.css'

const monthlySales = [
  { month: '12월', amount: 3200000 },
  { month: '1월', amount: 2800000 },
  { month: '2월', amount: 3500000 },
  { month: '3월', amount: 4100000 },
  { month: '4월', amount: 3800000 },
  { month: '5월', amount: 4600000 },
]

const staffStats = [
  {
    name: '김매니저',
    bookings: 42,
    sales: 1820000,
    todayBookings: 4,
    todayTotal: 5,
  },
  {
    name: '이스태프',
    bookings: 38,
    sales: 1540000,
    todayBookings: 3,
    todayTotal: 4,
  },
  {
    name: '박스태프',
    bookings: 31,
    sales: 1240000,
    todayBookings: 0,
    todayTotal: 0,
    isOff: true,
  },
]

const serviceStats = [
  { name: '커트', count: 48, ratio: 43 },
  { name: '염색', count: 32, ratio: 29 },
  { name: '파마', count: 18, ratio: 16 },
  { name: '클리닉', count: 13, ratio: 12 },
]

const unpaidCustomers = [
  { customer_id: '1', name: '이수진', unpaid_amount: 80000, unpaid_count: 1 },
  { customer_id: '2', name: '박지현', unpaid_amount: 30000, unpaid_count: 1 },
  { customer_id: '3', name: '홍길동', unpaid_amount: 50000, unpaid_count: 2 },
]

function formatPrice(amount: number) {
  if (amount >= 100000000) return `${(amount / 100000000).toFixed(1)}억원`
  if (amount >= 10000) return `${(amount / 10000).toFixed(0)}만원`
  return `${amount.toLocaleString()}원`
}

function formatPriceFull(amount: number) {
  return `₩${amount.toLocaleString()}`
}

export default function Dashboard() {
  const maxSales = Math.max(...monthlySales.map((m) => m.amount))
  const thisMonth = monthlySales[monthlySales.length - 1]
  const lastMonth = monthlySales[monthlySales.length - 2]
  const salesGrowth = Math.round(
    ((thisMonth.amount - lastMonth.amount) / lastMonth.amount) * 100
  )

  const offStaff = staffStats.filter((s) => s.isOff)
  const workingStaff = staffStats.filter((s) => !s.isOff)
  const totalUnpaid = unpaidCustomers.reduce((s, c) => s + c.unpaid_amount, 0)

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>대시보드</h1>
          <p className={styles.subtitle}>매장 현황을 한눈에 확인합니다</p>
        </div>
        <div className={styles.dateChip}>
          <MdCalendarToday size={14} />
          2026년 5월
        </div>
      </div>

      {/* ─── 요약 카드 ───────────────────────────── */}
      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon} style={{ background: '#eef2ff' }}>
            <MdCalendarToday size={20} style={{ color: '#6366f1' }} />
          </div>
          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>오늘 예약</span>
            <span className={styles.summaryValue}>8건</span>
          </div>
          <div className={`${styles.summaryBadge} ${styles.badgeUp}`}>
            <MdArrowUpward size={12} />2
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon} style={{ background: '#f0fdf4' }}>
            <MdAttachMoney size={20} style={{ color: '#22c55e' }} />
          </div>
          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>이번 달 매출</span>
            <div className={styles.tooltip}>
              <span className={styles.summaryValue}>
                {formatPrice(thisMonth.amount)}
              </span>
              <span className={styles.tooltipText}>
                {formatPriceFull(thisMonth.amount)}원
              </span>
            </div>
          </div>
          <div
            className={`${styles.summaryBadge} ${salesGrowth >= 0 ? styles.badgeUp : styles.badgeDown}`}
          >
            {salesGrowth >= 0 ? (
              <MdArrowUpward size={12} />
            ) : (
              <MdArrowDownward size={12} />
            )}
            {Math.abs(salesGrowth)}%
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon} style={{ background: '#fef3c7' }}>
            <MdWarning size={20} style={{ color: '#d97706' }} />
          </div>
          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>미수금</span>
            <span className={styles.summaryValue} style={{ color: '#d97706' }}>
              {formatPrice(totalUnpaid)}
            </span>
          </div>
          <div className={styles.summarySubLabel}>
            {unpaidCustomers.length}건
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon} style={{ background: '#fdf4ff' }}>
            <MdPeople size={20} style={{ color: '#a855f7' }} />
          </div>
          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>신규 고객</span>
            <span className={styles.summaryValue}>12명</span>
          </div>
          <div className={`${styles.summaryBadge} ${styles.badgeUp}`}>
            <MdArrowUpward size={12} />3
          </div>
        </div>
      </div>

      {/* ─── 메인 콘텐츠 ─────────────────────────── */}
      <div className={styles.mainGrid}>
        {/* 월별 매출 차트 */}
        <div className={styles.card} style={{ gridColumn: 'span 2' }}>
          <div className={styles.cardHeader}>
            <span className={styles.cardTitle}>월별 매출</span>
            <span className={styles.cardSub}>최근 6개월</span>
          </div>
          <div className={styles.barChart}>
            {monthlySales.map((m, i) => {
              const isLast = i === monthlySales.length - 1
              const height = (m.amount / maxSales) * 100
              return (
                <div key={m.month} className={styles.barGroup}>
                  <span className={styles.barValue}>
                    {formatPrice(m.amount)}
                  </span>
                  <div className={styles.barWrap}>
                    <div
                      className={`${styles.bar} ${isLast ? styles.barCurrent : ''}`}
                      style={{ height: `${height}%` }}
                    />
                  </div>
                  <span className={styles.barLabel}>{m.month}</span>
                </div>
              )
            })}
          </div>
        </div>

        {/* 서비스별 인기도 */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <span className={styles.cardTitle}>서비스 인기도</span>
            <span className={styles.cardSub}>이번 달</span>
          </div>
          <div className={styles.serviceList}>
            {serviceStats.map((s, i) => (
              <div key={s.name} className={styles.serviceItem}>
                <div className={styles.serviceRank}>
                  {i === 0 ? (
                    <MdStar size={14} style={{ color: '#f59e0b' }} />
                  ) : (
                    <span>{i + 1}</span>
                  )}
                </div>
                <div className={styles.serviceInfo}>
                  <div className={styles.serviceTop}>
                    <span className={styles.serviceName}>{s.name}</span>
                    <span className={styles.serviceCount}>{s.count}건</span>
                  </div>
                  <div className={styles.serviceBar}>
                    <div
                      className={styles.serviceBarFill}
                      style={{ width: `${s.ratio}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ─── 하단 그리드 ─────────────────────────── */}
      <div className={styles.bottomGrid}>
        {/* 오늘 스태프별 예약 */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <span className={styles.cardTitle}>오늘 스태프별 예약</span>
            <span className={styles.cardSub}>진행 현황</span>
          </div>
          <div className={styles.staffList}>
            {workingStaff.map((s) => (
              <div key={s.name} className={styles.staffItem}>
                <div className={styles.staffAvatar}>{s.name[0]}</div>
                <div className={styles.staffInfo}>
                  <span className={styles.staffName}>{s.name}</span>
                  <span className={styles.staffMeta}>
                    {s.todayBookings}/{s.todayTotal}건 완료
                  </span>
                </div>
                <div className={styles.staffProgress}>
                  <span className={styles.staffProgressText}>
                    {s.todayTotal === 0
                      ? 0
                      : Math.round((s.todayBookings / s.todayTotal) * 100)}
                    %
                  </span>
                  <div className={styles.staffProgressBar}>
                    <div
                      className={styles.staffProgressFill}
                      style={{
                        width:
                          s.todayTotal === 0
                            ? '0%'
                            : `${(s.todayBookings / s.todayTotal) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 오늘 휴무 스태프 */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <span className={styles.cardTitle}>오늘 휴무</span>
            <span className={styles.cardSub}>{offStaff.length}명</span>
          </div>
          {offStaff.length === 0 ? (
            <p className={styles.empty}>휴무 스태프가 없습니다</p>
          ) : (
            <div className={styles.offList}>
              {offStaff.map((s) => (
                <div key={s.name} className={styles.offItem}>
                  <div className={styles.offAvatar}>{s.name[0]}</div>
                  <span className={styles.offName}>{s.name}</span>
                  <span className={styles.offBadge}>휴무</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 미수금 고객 */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <span className={styles.cardTitle}>미수금 고객</span>
            <span className={styles.cardSub} style={{ color: '#d97706' }}>
              총 {formatPrice(totalUnpaid)}
            </span>
          </div>
          {unpaidCustomers.length === 0 ? (
            <p className={styles.empty}>미수금이 없습니다</p>
          ) : (
            <div className={styles.unpaidList}>
              {unpaidCustomers.map((c) => (
                <div key={c.customer_id} className={styles.unpaidItem}>
                  <div className={styles.unpaidAvatar}>{c.name[0]}</div>
                  <div className={styles.unpaidInfo}>
                    <span className={styles.unpaidName}>{c.name}</span>
                    <span className={styles.unpaidCount}>
                      {c.unpaid_count}건
                    </span>
                  </div>
                  <span className={styles.unpaidAmount}>
                    {formatPrice(c.unpaid_amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
