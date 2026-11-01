import { useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
  XAxis,
  YAxis,
} from 'recharts'
import styles from './StatsPage.module.css'

// ─── 더미 데이터 ──────────────────────────────
const dailySales = [
  { label: '5/20', amount: 280000 },
  { label: '5/21', amount: 420000 },
  { label: '5/22', amount: 310000 },
  { label: '5/23', amount: 580000 },
  { label: '5/24', amount: 490000 },
  { label: '5/25', amount: 0 },
  { label: '5/26', amount: 640000 },
  { label: '5/27', amount: 520000 },
  { label: '5/28', amount: 380000 },
  { label: '5/29', amount: 710000 },
]

const monthlySales = [
  { label: '12월', amount: 3200000 },
  { label: '1월', amount: 2800000 },
  { label: '2월', amount: 3500000 },
  { label: '3월', amount: 4100000 },
  { label: '4월', amount: 3800000 },
  { label: '5월', amount: 4600000 },
]

const yearlySales = [
  { label: '2022', amount: 28000000 },
  { label: '2023', amount: 34000000 },
  { label: '2024', amount: 41000000 },
  { label: '2025', amount: 52000000 },
  { label: '2026', amount: 22000000 },
]

const dayOfWeekData = [
  { label: '월', count: 24 },
  { label: '화', count: 31 },
  { label: '수', count: 28 },
  { label: '목', count: 36 },
  { label: '금', count: 42 },
  { label: '토', count: 58 },
  { label: '일', count: 0 },
]

const timeSlotData = [
  { label: '09시', count: 8 },
  { label: '10시', count: 22 },
  { label: '11시', count: 31 },
  { label: '12시', count: 18 },
  { label: '13시', count: 24 },
  { label: '14시', count: 35 },
  { label: '15시', count: 38 },
  { label: '16시', count: 29 },
  { label: '17시', count: 21 },
  { label: '18시', count: 14 },
  { label: '19시', count: 6 },
]

const staffSalesData = {
  전체: [
    { label: '12월', amount: 3200000 },
    { label: '1월', amount: 2800000 },
    { label: '2월', amount: 3500000 },
    { label: '3월', amount: 4100000 },
    { label: '4월', amount: 3800000 },
    { label: '5월', amount: 4600000 },
  ],
  김매니저: [
    { label: '12월', amount: 1380000 },
    { label: '1월', amount: 1200000 },
    { label: '2월', amount: 1500000 },
    { label: '3월', amount: 1760000 },
    { label: '4월', amount: 1630000 },
    { label: '5월', amount: 1820000 },
  ],
  이스태프: [
    { label: '12월', amount: 1100000 },
    { label: '1월', amount: 960000 },
    { label: '2월', amount: 1200000 },
    { label: '3월', amount: 1410000 },
    { label: '4월', amount: 1310000 },
    { label: '5월', amount: 1540000 },
  ],
  박스태프: [
    { label: '12월', amount: 720000 },
    { label: '1월', amount: 640000 },
    { label: '2월', amount: 800000 },
    { label: '3월', amount: 930000 },
    { label: '4월', amount: 860000 },
    { label: '5월', amount: 1240000 },
  ],
}

type Period = 'daily' | 'monthly' | 'yearly'
type Staff = '전체' | '김매니저' | '이스태프' | '박스태프'

const STAFF_LIST: Staff[] = ['전체', '김매니저', '이스태프', '박스태프']

function formatPrice(amount: number) {
  if (amount >= 100000000) return `${(amount / 100000000).toFixed(1)}억원`
  if (amount >= 10000) return `${(amount / 10000).toFixed(0)}만원`
  return `${amount.toLocaleString()}원`
}

function formatPriceFull(amount: number) {
  return `${amount.toLocaleString()}원`
}

// 커스텀 툴팁
function CustomTooltip({ active, payload, label }: TooltipContentProps) {
  if (!active || !payload?.length) return null
  return (
    <div className={styles.chartTooltip}>
      <span className={styles.chartTooltipLabel}>{label}</span>
      {payload.map((p, i) => (
        <span key={i} className={styles.chartTooltipValue}>
          {p.name === 'amount' ? formatPriceFull(Number(p.value)) : `${p.value}건`}
        </span>
      ))}
    </div>
  )
}

export default function StatsPage() {
  const [period, setPeriod] = useState<Period>('monthly')
  const [selectedStaff, setSelectedStaff] = useState<Staff>('전체')

  // 변경
  const salesData =
    period === 'daily'
      ? dailySales
      : period === 'yearly'
        ? yearlySales
        : staffSalesData[selectedStaff]

  // 요약 통계
  const totalSales = salesData.reduce((s, d) => s + d.amount, 0)
  const avgSales = Math.round(
    totalSales / salesData.filter((d) => d.amount > 0).length
  )
  const maxDay = salesData.reduce((a, b) => (a.amount > b.amount ? a : b))

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>통계</h1>
          <p className={styles.subtitle}>매장 매출과 예약 현황을 분석합니다</p>
        </div>
      </div>

      {/* ─── 매출 통계 ───────────────────────────── */}
      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTitle}>매출 통계</span>
          <div className={styles.controls}>
            {/* 기간 토글 */}
            <div className={styles.toggle}>
              {(['daily', 'monthly', 'yearly'] as Period[]).map((p) => (
                <button
                  key={p}
                  className={`${styles.toggleBtn} ${period === p ? styles.toggleBtnActive : ''}`}
                  onClick={() => setPeriod(p)}
                >
                  {p === 'daily' ? '일별' : p === 'monthly' ? '월별' : '연도별'}
                </button>
              ))}
            </div>
            {/* 직원 선택 */}
            <select
              className={styles.staffSelect}
              value={selectedStaff}
              onChange={(e) => setSelectedStaff(e.target.value as Staff)}
            >
              {STAFF_LIST.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 요약 카드 */}
        <div className={styles.summaryRow}>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>총 매출</span>
            <span className={styles.summaryValue}>
              {formatPrice(totalSales)}
            </span>
            <span className={styles.summaryFull}>
              {formatPriceFull(totalSales)}
            </span>
          </div>
          <div className={styles.summaryDivider} />
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>평균 매출</span>
            <span className={styles.summaryValue}>{formatPrice(avgSales)}</span>
            <span className={styles.summaryFull}>
              {formatPriceFull(avgSales)}
            </span>
          </div>
          <div className={styles.summaryDivider} />
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>최고 매출</span>
            <span className={styles.summaryValue}>
              {formatPrice(maxDay.amount)}
            </span>
            <span className={styles.summaryFull}>
              {maxDay.label} · {formatPriceFull(maxDay.amount)}
            </span>
          </div>
        </div>

        {/* 매출 차트 */}
        <div className={styles.chartWrap}>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart
              data={salesData}
              margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
            >
              <defs>
                <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor="var(--color-primary)"
                    stopOpacity={0.2}
                  />
                  <stop
                    offset="95%"
                    stopColor="var(--color-primary)"
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--color-border)"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: 'var(--color-text-secondary)' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => formatPrice(v)}
                tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
                axisLine={false}
                tickLine={false}
                width={60}
              />
              <Tooltip content={CustomTooltip} />
              <Area
                type="monotone"
                dataKey="amount"
                stroke="var(--color-primary)"
                strokeWidth={2}
                fill="url(#salesGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* 직원별 비교 (전체일 때만) */}
        {selectedStaff === '전체' && period === 'monthly' && (
          <div className={styles.staffCompare}>
            <span className={styles.compareTitle}>직원별 월별 매출</span>
            <div className={styles.chartWrap}>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart
                  data={monthlySales}
                  margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--color-border)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: 'var(--color-text-secondary)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => formatPrice(v)}
                    tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
                    axisLine={false}
                    tickLine={false}
                    width={60}
                  />
                  <Tooltip content={CustomTooltip} />
                  <Bar
                    dataKey="amount"
                    fill="var(--color-primary)"
                    radius={[4, 4, 0, 0]}
                    opacity={0.8}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* ─── 예약 현황 ───────────────────────────── */}
      <div className={styles.chartGrid}>
        {/* 요일별 예약 */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTitle}>요일별 예약 현황</span>
            <span className={styles.sectionSub}>이번 달</span>
          </div>
          <div className={styles.chartWrap}>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart
                data={dayOfWeekData}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--color-border)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: 'var(--color-text-secondary)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={CustomTooltip} />
                <Bar
                  dataKey="count"
                  fill="var(--color-primary)"
                  radius={[4, 4, 0, 0]}
                  label={false}
                  // 일요일(0건)은 연하게
                  // @ts-expect-error - recharts Bar에는 없는 prop이지만 커스텀 렌더링에 씀
                  cells={dayOfWeekData.map((d, i) => (
                    <rect
                      key={i}
                      fill={
                        d.count === 0
                          ? 'var(--color-border)'
                          : 'var(--color-primary)'
                      }
                    />
                  ))}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className={styles.peakInfo}>
            <span className={styles.peakLabel}>🔥 피크 요일</span>
            <span className={styles.peakValue}>토요일 (58건)</span>
          </div>
        </div>

        {/* 시간대별 예약 */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTitle}>시간대별 예약 현황</span>
            <span className={styles.sectionSub}>이번 달</span>
          </div>
          <div className={styles.chartWrap}>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart
                data={timeSlotData}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--color-border)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={CustomTooltip} />
                <Bar
                  dataKey="count"
                  fill="var(--color-primary)"
                  radius={[4, 4, 0, 0]}
                  opacity={0.85}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className={styles.peakInfo}>
            <span className={styles.peakLabel}>🔥 피크 타임</span>
            <span className={styles.peakValue}>오후 3시 (38건)</span>
          </div>
        </div>
      </div>
    </div>
  )
}
