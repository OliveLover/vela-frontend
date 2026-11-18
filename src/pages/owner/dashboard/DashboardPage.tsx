import { useState } from 'react'
import {
  MdArrowDownward,
  MdArrowUpward,
  MdAttachMoney,
  MdCalendarToday,
  MdChevronLeft,
  MdChevronRight,
  MdPeople,
  MdStar,
  MdWarning,
} from 'react-icons/md'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useDashboard } from '../../../features/dashboard/api/useDashboard.ts'
import type { DashboardGranularity } from '../../../features/dashboard/types.ts'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import { useAuthStore } from '../../../store/authStore.ts'
import styles from './DashboardPage.module.css'

const GRANULARITY_OPTIONS: { label: string; value: DashboardGranularity }[] = [
  { label: '일별', value: 'day' },
  { label: '월별', value: 'month' },
  { label: '연별', value: 'year' },
]

const SERVICE_COLORS = ['#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899']

function formatPrice(amount: number) {
  if (amount >= 100000000) return `${(amount / 100000000).toFixed(1)}억원`
  if (amount >= 10000) return `${(amount / 10000).toFixed(0)}만원`
  return `${amount.toLocaleString()}원`
}

function formatPriceFull(amount: number) {
  return `₩${amount.toLocaleString()}`
}

function todayStr() {
  return new Date().toISOString().split('T')[0]
}

function shiftRefDate(date: string, granularity: DashboardGranularity, delta: 1 | -1): string {
  const d = new Date(`${date}T00:00:00`)
  if (granularity === 'day') d.setDate(d.getDate() + delta)
  else if (granularity === 'month') d.setMonth(d.getMonth() + delta)
  else d.setFullYear(d.getFullYear() + delta)
  return d.toISOString().split('T')[0]
}

function formatRefDateLabel(date: string, granularity: DashboardGranularity): string {
  const d = new Date(`${date}T00:00:00`)
  if (granularity === 'day') {
    return d.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' })
  }
  if (granularity === 'month') {
    return d.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long' })
  }
  return `${d.getFullYear()}년`
}

const chartTooltipStyle = {
  background: 'var(--color-bg)',
  border: '0.5px solid var(--color-border)',
  borderRadius: 8,
  fontSize: 13,
}

export default function Dashboard() {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const [granularity, setGranularity] = useState<DashboardGranularity>('day')
  const [refDate, setRefDate] = useState(() => todayStr())
  const { data, isLoading } = useDashboard(userId, granularity, refDate)

  if (isLoading || !data) {
    return (
      <div className={styles.pageLoader}>
        <Spinner />
      </div>
    )
  }

  const bookingDiff = data.today_booking_count - data.today_booking_count_yesterday
  const salesGrowth = data.last_month_revenue > 0
    ? Math.round(((data.month_revenue - data.last_month_revenue) / data.last_month_revenue) * 100)
    : null
  const newCustomerDiff = data.new_customer_count_this_month - data.new_customer_count_last_month
  const serviceTotal = data.service_popularity.reduce((sum, s) => sum + s.count, 0) || 1

  const handleGranularityChange = (g: DashboardGranularity) => {
    setGranularity(g)
    setRefDate(todayStr())
  }

  const monthChartData = (data.daily_revenue_trend ?? []).map((p) => ({
    day: `${p.day}일`,
    이번달: p.this_amount,
    지난달: p.last_amount,
  }))

  const yearChartData = (data.monthly_revenue_trend ?? []).map((p) => ({
    month: `${p.month}월`,
    올해: p.this_amount,
    작년: p.last_amount,
  }))

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>대시보드</h1>
          <p className={styles.subtitle}>매장 현황을 한눈에 확인합니다</p>
        </div>
        <div className={styles.headerControls}>
          <div className={styles.granularitySelector}>
            {GRANULARITY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                className={`${styles.granularityBtn} ${granularity === opt.value ? styles.granularityBtnActive : ''}`}
                onClick={() => handleGranularityChange(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className={styles.dateNav}>
            <button
              className={styles.dateNavBtn}
              onClick={() => setRefDate((d) => shiftRefDate(d, granularity, -1))}
            >
              <MdChevronLeft size={18} />
            </button>
            <div className={styles.dateChip}>
              <MdCalendarToday size={14} />
              {formatRefDateLabel(refDate, granularity)}
            </div>
            <button
              className={styles.dateNavBtn}
              onClick={() => setRefDate((d) => shiftRefDate(d, granularity, 1))}
            >
              <MdChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* ─── 요약 카드 (탭과 무관하게 항상 실제 오늘/이번달 기준) ───────────── */}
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

      {/* ─── 일별 탭 ──────────────────────────────── */}
      {granularity === 'day' && (
        <>
          <div className={styles.progressWrap}>
            <div className={styles.progressHeader}>
              <span className={styles.progressLabel}>하루 진행률</span>
              <span className={styles.progressPercent}>{data.daily_progress_percent ?? 0}%</span>
            </div>
            <div className={styles.progressBar}>
              <div className={styles.progressFill} style={{ width: `${data.daily_progress_percent ?? 0}%` }} />
            </div>
          </div>

          <div className={styles.statsGrid}>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>예약</span>
              <span className={styles.statValue}>{data.daily_status_counts?.confirmed_count ?? 0}건</span>
            </div>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>시술중</span>
              <span className={styles.statValue}>{data.daily_status_counts?.in_progress_count ?? 0}건</span>
            </div>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>수납완료</span>
              <span className={`${styles.statValue} ${styles.statPaid}`}>
                {data.daily_status_counts?.paid_count ?? 0}건
              </span>
            </div>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>미수금</span>
              <span className={`${styles.statValue} ${styles.statUnpaidVal}`}>
                {data.daily_status_counts?.unpaid_count ?? 0}건
              </span>
            </div>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>취소</span>
              <span className={`${styles.statValue} ${styles.statCancelled}`}>
                {data.daily_status_counts?.cancelled_count ?? 0}건
              </span>
            </div>
          </div>

          <div className={styles.mainGrid}>
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>일별 총매출</span>
              </div>
              <span className={styles.bigNumber}>{formatPrice(data.day_revenue ?? 0)}</span>
            </div>

            <div className={styles.card} style={{ gridColumn: 'span 2' }}>
              <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>서비스 인기도</span>
              </div>
              {data.service_popularity.length === 0 ? (
                <p className={styles.empty}>이 날 시술 기록이 없어요</p>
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
        </>
      )}

      {/* ─── 월별 탭 ──────────────────────────────── */}
      {granularity === 'month' && (
        <>
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <span className={styles.cardTitle}>일별 매출 추이</span>
              <span className={styles.cardSub}>이번 달 vs 지난달</span>
            </div>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={monthChartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                <XAxis
                  dataKey="day"
                  interval={3}
                  tick={{ fontSize: 12, fill: 'var(--color-text-secondary)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v: number) => formatPrice(v)}
                  tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
                  axisLine={false}
                  tickLine={false}
                  width={50}
                />
                <Tooltip
                  formatter={(value) => [`₩${(value as number).toLocaleString()}`, '']}
                  contentStyle={chartTooltipStyle}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="이번달" stroke="#6366f1" strokeWidth={2} dot={false} />
                <Line
                  type="monotone"
                  dataKey="지난달"
                  stroke="#9ca3af"
                  strokeWidth={2}
                  dot={false}
                  strokeDasharray="4 2"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className={styles.mainGrid}>
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>월 누계 총매출</span>
              </div>
              <span className={styles.bigNumber}>{formatPrice(data.month_revenue)}</span>
            </div>

            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>누적 미수금</span>
              </div>
              <span className={styles.bigNumber} style={{ color: '#d97706' }}>
                {formatPrice(data.total_unpaid_amount)}
              </span>
            </div>

            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>서비스 인기도</span>
              </div>
              {data.service_popularity.length === 0 ? (
                <p className={styles.empty}>이 달 시술 기록이 없어요</p>
              ) : (
                <div className={styles.pieWrap}>
                  <ResponsiveContainer width="100%" height={140}>
                    <PieChart>
                      <Pie
                        data={data.service_popularity}
                        cx="50%"
                        cy="50%"
                        innerRadius={36}
                        outerRadius={60}
                        paddingAngle={3}
                        dataKey="count"
                      >
                        {data.service_popularity.map((entry, index) => (
                          <Cell key={entry.service_name} fill={SERVICE_COLORS[index % SERVICE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => [`${value}건`, '']} contentStyle={chartTooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className={styles.pieLegend}>
                    {data.service_popularity.map((s, i) => (
                      <div key={s.service_name} className={styles.legendItem}>
                        <span
                          className={styles.legendDot}
                          style={{ background: SERVICE_COLORS[i % SERVICE_COLORS.length] }}
                        />
                        <span className={styles.legendName}>{s.service_name}</span>
                        <span className={styles.legendValue}>{Math.round((s.count / serviceTotal) * 100)}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ─── 연별 탭 ──────────────────────────────── */}
      {granularity === 'year' && (
        <>
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <span className={styles.cardTitle}>월별 매출 비교</span>
              <span className={styles.cardSub}>올해 vs 작년</span>
            </div>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={yearChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 12, fill: 'var(--color-text-secondary)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v: number) => formatPrice(v)}
                  tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
                  axisLine={false}
                  tickLine={false}
                  width={50}
                />
                <Tooltip
                  formatter={(value) => [`₩${(value as number).toLocaleString()}`, '']}
                  contentStyle={chartTooltipStyle}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="올해" fill="#6366f1" radius={[3, 3, 0, 0]} />
                <Bar dataKey="작년" fill="#c7d2fe" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <span className={styles.cardTitle}>연 누계 총매출</span>
            </div>
            <span className={styles.bigNumber}>{formatPrice(data.year_revenue ?? 0)}</span>
          </div>
        </>
      )}

      {/* ─── 하단 그리드 (탭과 무관하게 항상 오늘 기준) ─────────────────── */}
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
