import {
  MdArrowDownward,
  MdArrowUpward,
  MdAttachMoney,
  MdCalendarToday,
  MdPeople,
  MdStar,
  MdWarning,
} from 'react-icons/md'
import { useDashboard } from '../../../features/dashboard/api/useDashboard.ts'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import { useAuthStore } from '../../../store/authStore.ts'
import styles from './DashboardPage.module.css'

function formatPrice(amount: number) {
  if (amount >= 100000000) return `${(amount / 100000000).toFixed(1)}억원`
  if (amount >= 10000) return `${(amount / 10000).toFixed(0)}만원`
  return `${amount.toLocaleString()}원`
}

function formatPriceFull(amount: number) {
  return `₩${amount.toLocaleString()}`
}

function formatMonthLabel(yyyyMM: string) {
  const month = Number(yyyyMM.split('-')[1])
  return `${month}월`
}

export default function Dashboard() {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const { data, isLoading } = useDashboard(userId)

  if (isLoading || !data) {
    return (
      <div className={styles.pageLoader}>
        <Spinner />
      </div>
    )
  }

  const maxSales = Math.max(...data.monthly_sales.map((m) => m.amount), 1)
  const bookingDiff = data.today_booking_count - data.today_booking_count_yesterday
  const salesGrowth = data.last_month_revenue > 0
    ? Math.round(((data.month_revenue - data.last_month_revenue) / data.last_month_revenue) * 100)
    : null
  const newCustomerDiff = data.new_customer_count_this_month - data.new_customer_count_last_month
  const serviceTotal = data.service_popularity.reduce((sum, s) => sum + s.count, 0) || 1

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>대시보드</h1>
          <p className={styles.subtitle}>매장 현황을 한눈에 확인합니다</p>
        </div>
        <div className={styles.dateChip}>
          <MdCalendarToday size={14} />
          {new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long' })}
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
            <span className={styles.summaryValue}>{data.today_booking_count}건</span>
          </div>
          {bookingDiff !== 0 && (
            <div className={`${styles.summaryBadge} ${bookingDiff > 0 ? styles.badgeUp : styles.badgeDown}`}>
              {bookingDiff > 0 ? <MdArrowUpward size={12} /> : <MdArrowDownward size={12} />}
              {Math.abs(bookingDiff)}
            </div>
          )}
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon} style={{ background: '#f0fdf4' }}>
            <MdAttachMoney size={20} style={{ color: '#22c55e' }} />
          </div>
          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>이번 달 매출</span>
            <div className={styles.tooltip}>
              <span className={styles.summaryValue}>{formatPrice(data.month_revenue)}</span>
              <span className={styles.tooltipText}>{formatPriceFull(data.month_revenue)}원</span>
            </div>
          </div>
          {salesGrowth !== null && (
            <div className={`${styles.summaryBadge} ${salesGrowth >= 0 ? styles.badgeUp : styles.badgeDown}`}>
              {salesGrowth >= 0 ? <MdArrowUpward size={12} /> : <MdArrowDownward size={12} />}
              {Math.abs(salesGrowth)}%
            </div>
          )}
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon} style={{ background: '#fef3c7' }}>
            <MdWarning size={20} style={{ color: '#d97706' }} />
          </div>
          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>누적 미수금</span>
            <span className={styles.summaryValue} style={{ color: '#d97706' }}>
              {formatPrice(data.total_unpaid_amount)}
            </span>
          </div>
          <div className={styles.summarySubLabel}>{data.unpaid_customer_count}건</div>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon} style={{ background: '#fdf4ff' }}>
            <MdPeople size={20} style={{ color: '#a855f7' }} />
          </div>
          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>신규 고객</span>
            <span className={styles.summaryValue}>{data.new_customer_count_this_month}명</span>
          </div>
          {newCustomerDiff !== 0 && (
            <div className={`${styles.summaryBadge} ${newCustomerDiff > 0 ? styles.badgeUp : styles.badgeDown}`}>
              {newCustomerDiff > 0 ? <MdArrowUpward size={12} /> : <MdArrowDownward size={12} />}
              {Math.abs(newCustomerDiff)}
            </div>
          )}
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
            {data.monthly_sales.map((m, i) => {
              const isLast = i === data.monthly_sales.length - 1
              const height = (m.amount / maxSales) * 100
              return (
                <div key={m.month} className={styles.barGroup}>
                  <span className={styles.barValue}>{formatPrice(m.amount)}</span>
                  <div className={styles.barWrap}>
                    <div
                      className={`${styles.bar} ${isLast ? styles.barCurrent : ''}`}
                      style={{ height: `${height}%` }}
                    />
                  </div>
                  <span className={styles.barLabel}>{formatMonthLabel(m.month)}</span>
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
          {data.service_popularity.length === 0 ? (
            <p className={styles.empty}>이번 달 시술 기록이 없어요</p>
          ) : (
            <div className={styles.serviceList}>
              {data.service_popularity.map((s, i) => (
                <div key={s.service_name} className={styles.serviceItem}>
                  <div className={styles.serviceRank}>
                    {i === 0 ? <MdStar size={14} style={{ color: '#f59e0b' }} /> : <span>{i + 1}</span>}
                  </div>
                  <div className={styles.serviceInfo}>
                    <div className={styles.serviceTop}>
                      <span className={styles.serviceName}>{s.service_name}</span>
                      <span className={styles.serviceCount}>{s.count}건</span>
                    </div>
                    <div className={styles.serviceBar}>
                      <div
                        className={styles.serviceBarFill}
                        style={{ width: `${Math.round((s.count / serviceTotal) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ─── 하단 그리드 ─────────────────────────── */}
      <div className={styles.bottomGrid}>
        {/* 오늘 예약 */}
        <div className={`${styles.card} ${styles.bottomCard}`}>
          <div className={styles.cardHeader}>
            <span className={styles.cardTitle}>오늘 예약</span>
            <span className={styles.cardSub}>진행 현황</span>
          </div>
          <div className={styles.cardScrollArea}>
            {data.staff_today.length === 0 ? (
              <p className={styles.empty}>오늘 배정된 예약이 없어요</p>
            ) : (
              <div className={styles.staffList}>
                {data.staff_today.map((s) => (
                  <div key={s.shop_user_id} className={styles.staffItem}>
                    <div className={styles.staffAvatar}>{s.staff_name[0]}</div>
                    <div className={styles.staffInfo}>
                      <span className={styles.staffName}>{s.staff_name}</span>
                      <span className={styles.staffMeta}>{s.completed_count}/{s.total_count}건 완료</span>
                    </div>
                    <div className={styles.staffProgress}>
                      <span className={styles.staffProgressText}>
                        {s.total_count === 0 ? 0 : Math.round((s.completed_count / s.total_count) * 100)}%
                      </span>
                      <div className={styles.staffProgressBar}>
                        <div
                          className={styles.staffProgressFill}
                          style={{ width: s.total_count === 0 ? '0%' : `${(s.completed_count / s.total_count) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 오늘 상담 */}
        <div className={`${styles.card} ${styles.bottomCard}`}>
          <div className={styles.cardHeader}>
            <span className={styles.cardTitle}>오늘 상담</span>
            <span className={styles.cardSub}>진행 현황</span>
          </div>
          <div className={styles.cardScrollArea}>
            {data.consultation_today.length === 0 ? (
              <p className={styles.empty}>오늘 배정된 상담이 없어요</p>
            ) : (
              <div className={styles.staffList}>
                {data.consultation_today.map((s) => (
                  <div key={s.shop_user_id} className={styles.staffItem}>
                    <div className={styles.staffAvatar}>{s.staff_name[0]}</div>
                    <div className={styles.staffInfo}>
                      <span className={styles.staffName}>{s.staff_name}</span>
                      <span className={styles.staffMeta}>{s.completed_count}/{s.total_count}건 완료</span>
                    </div>
                    <div className={styles.staffProgress}>
                      <span className={styles.staffProgressText}>
                        {s.total_count === 0 ? 0 : Math.round((s.completed_count / s.total_count) * 100)}%
                      </span>
                      <div className={styles.staffProgressBar}>
                        <div
                          className={styles.staffProgressFill}
                          style={{ width: s.total_count === 0 ? '0%' : `${(s.completed_count / s.total_count) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 누적 미수금 고객 */}
        <div className={`${styles.card} ${styles.bottomCard}`}>
          <div className={styles.cardHeader}>
            <span className={styles.cardTitle}>누적 미수금 고객</span>
            <span className={styles.cardSub} style={{ color: '#d97706' }}>
              총 {formatPrice(data.total_unpaid_amount)}
            </span>
          </div>
          <div className={styles.cardScrollArea}>
            {data.unpaid_customers.length === 0 ? (
              <p className={styles.empty}>미수금이 없습니다</p>
            ) : (
              <div className={styles.unpaidList}>
                {data.unpaid_customers.map((c) => (
                  <div key={c.customer_id} className={styles.unpaidItem}>
                    <div className={styles.unpaidAvatar}>{c.name[0]}</div>
                    <div className={styles.unpaidInfo}>
                      <span className={styles.unpaidName}>{c.name}</span>
                      <span className={styles.unpaidCount}>{c.unpaid_count}건</span>
                    </div>
                    <span className={styles.unpaidAmount}>{formatPrice(c.unpaid_amount)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
