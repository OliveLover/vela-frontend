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

// 더미 데이터
const monthlySales = [
  { month: '12월', amount: 3200000 },
  { month: '1월', amount: 2800000 },
  { month: '2월', amount: 3500000 },
  { month: '3월', amount: 4100000 },
  { month: '4월', amount: 3800000 },
  { month: '5월', amount: 4600000 },
]

const staffStats = [
  { name: '김매니저', bookings: 42, sales: 1820000 },
  { name: '이스태프', bookings: 38, sales: 1540000 },
  { name: '박스태프', bookings: 31, sales: 1240000 },
]

const serviceStats = [
  { name: '커트', count: 48, ratio: 43 },
  { name: '염색', count: 32, ratio: 29 },
  { name: '파마', count: 18, ratio: 16 },
  { name: '클리닉', count: 13, ratio: 12 },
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
              ₩60,000
            </span>
          </div>
          <div className={styles.summarySubLabel}>2건</div>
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
        {/* 스태프별 현황 */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <span className={styles.cardTitle}>스태프별 현황</span>
            <span className={styles.cardSub}>이번 달</span>
          </div>
          <div className={styles.staffList}>
            {staffStats.map((s, i) => (
              <div key={s.name} className={styles.staffItem}>
                <div className={styles.staffAvatar}>{s.name[0]}</div>
                <div className={styles.staffInfo}>
                  <span className={styles.staffName}>{s.name}</span>
                  <span className={styles.staffMeta}>예약 {s.bookings}건</span>
                </div>
                <div className={styles.staffSales}>
                  <span className={styles.staffSalesAmount}>
                    {formatPrice(s.sales)}
                  </span>
                  <div className={styles.staffSalesBar}>
                    <div
                      className={styles.staffSalesBarFill}
                      style={{
                        width: `${(s.sales / staffStats[0].sales) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 플랜 현황 */}
        <div className={`${styles.card} ${styles.planCard}`}>
          <div className={styles.cardHeader}>
            <span className={styles.cardTitle}>구독 플랜</span>
          </div>
          <div className={styles.planBody}>
            <div className={styles.planBadge}>Pro</div>
            <div className={styles.planInfo}>
              <span className={styles.planName}>Pro 플랜 이용 중</span>
              <span className={styles.planDesc}>
                스태프 50명 · 시술 사진 3장
              </span>
            </div>
            <div className={styles.planDivider} />
            <div className={styles.planMeta}>
              <div className={styles.planMetaRow}>
                <span className={styles.planMetaLabel}>월 결제금액</span>
                <span className={styles.planMetaValue}>₩59,000</span>
              </div>
              <div className={styles.planMetaRow}>
                <span className={styles.planMetaLabel}>다음 결제일</span>
                <span className={styles.planMetaValue}>2026년 6월 1일</span>
              </div>
              <div className={styles.planMetaRow}>
                <span className={styles.planMetaLabel}>만료일</span>
                <span className={styles.planMetaValue}>2026년 6월 1일</span>
              </div>
            </div>
            <a href="/owner/subscription" className={styles.planLink}>
              구독 관리 →
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
