import { useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import styles from './StatsPage.module.css'

// ─── 기간 옵션 ────────────────────────────────
type Period = '1m' | '3m' | '6m' | '1y'

const periodOptions: { label: string; value: Period }[] = [
  { label: '1개월', value: '1m' },
  { label: '3개월', value: '3m' },
  { label: '6개월', value: '6m' },
  { label: '1년', value: '1y' },
]

// ─── 더미 데이터 ──────────────────────────────
const subscriptionTrend = [
  { month: '12월', active: 32, trial: 5, cancelled: 2 },
  { month: '1월', active: 35, trial: 6, cancelled: 1 },
  { month: '2월', active: 36, trial: 4, cancelled: 2 },
  { month: '3월', active: 38, trial: 5, cancelled: 1 },
  { month: '4월', active: 40, trial: 7, cancelled: 3 },
  { month: '5월', active: 41, trial: 8, cancelled: 2 },
]

const planRevenue = [
  { month: '12월', Free: 0, Basic: 580000, Pro: 590000, Enterprise: 99000 },
  { month: '1월', Free: 0, Basic: 667000, Pro: 649000, Enterprise: 99000 },
  { month: '2월', Free: 0, Basic: 609000, Pro: 649000, Enterprise: 99000 },
  { month: '3월', Free: 0, Basic: 754000, Pro: 708000, Enterprise: 99000 },
  { month: '4월', Free: 0, Basic: 812000, Pro: 826000, Enterprise: 99000 },
  { month: '5월', Free: 0, Basic: 841000, Pro: 884000, Enterprise: 99000 },
]

const signupChurn = [
  { month: '12월', 신규: 5, 해지: 2 },
  { month: '1월', 신규: 8, 해지: 1 },
  { month: '2월', 신규: 4, 해지: 3 },
  { month: '3월', 신규: 6, 해지: 2 },
  { month: '4월', 신규: 9, 해지: 4 },
  { month: '5월', 신규: 7, 해지: 2 },
]

const planTransition = [
  { label: '업그레이드', value: 14, color: '#6366f1' },
  { label: '다운그레이드', value: 4, color: '#f59e0b' },
  { label: '플랜 유지', value: 30, color: '#22c55e' },
]

// ─── 요약 지표 ────────────────────────────────
const summaryStats = [
  {
    label: '총 구독 전환',
    value: '48건',
    sub: '업그레이드 14 · 다운그레이드 4',
  },
  { label: '평균 구독 유지', value: '8.2개월', sub: '전월 대비 +0.3' },
  { label: '월평균 이탈률', value: '4.2%', sub: '전월 대비 -0.8%' },
  { label: '누적 매출', value: '₩9.2M', sub: '이번 달 ₩1.89M' },
]

export default function StatsPage() {
  const [period, setPeriod] = useState<Period>('6m')

  return (
    <div className={styles.page}>
      {/* 헤더 */}
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>통계</h1>
          <p className={styles.subtitle}>구독 및 매출 데이터를 분석합니다</p>
        </div>
        {/* 기간 선택 */}
        <div className={styles.periodSelector}>
          {periodOptions.map((opt) => (
            <button
              key={opt.value}
              className={`${styles.periodBtn} ${period === opt.value ? styles.periodBtnActive : ''}`}
              onClick={() => setPeriod(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 요약 지표 */}
      <div className={styles.summaryGrid}>
        {summaryStats.map((stat) => (
          <div key={stat.label} className={styles.summaryCard}>
            <span className={styles.summaryLabel}>{stat.label}</span>
            <span className={styles.summaryValue}>{stat.value}</span>
            <span className={styles.summarySub}>{stat.sub}</span>
          </div>
        ))}
      </div>

      {/* 구독 증감 추이 */}
      <div className={styles.chartCard}>
        <h2 className={styles.chartTitle}>구독 현황 추이</h2>
        <ResponsiveContainer width="100%" height={240}>
          <LineChart
            data={subscriptionTrend}
            margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="var(--color-border)"
              vertical={false}
            />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 12, fill: 'var(--color-text-secondary)' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                background: 'var(--color-bg)',
                border: '0.5px solid var(--color-border)',
                borderRadius: 8,
                fontSize: 13,
              }}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line
              type="monotone"
              dataKey="active"
              name="활성"
              stroke="#6366f1"
              strokeWidth={2}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="trial"
              name="체험"
              stroke="#3b82f6"
              strokeWidth={2}
              dot={false}
              strokeDasharray="4 2"
            />
            <Line
              type="monotone"
              dataKey="cancelled"
              name="해지"
              stroke="#ef4444"
              strokeWidth={2}
              dot={false}
              strokeDasharray="4 2"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* 차트 2열 */}
      <div className={styles.chartGrid}>
        {/* 플랜별 매출 */}
        <div className={styles.chartCard}>
          <h2 className={styles.chartTitle}>플랜별 매출</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart
              data={planRevenue}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--color-border)"
                vertical={false}
              />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 12, fill: 'var(--color-text-secondary)' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => `${(v / 10000).toFixed(0)}만`}
                tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
                axisLine={false}
                tickLine={false}
                width={44}
              />
              <Tooltip
                formatter={(value) => [
                  `₩${(value as number).toLocaleString()}`,
                  '',
                ]}
                contentStyle={{
                  background: 'var(--color-bg)',
                  border: '0.5px solid var(--color-border)',
                  borderRadius: 8,
                  fontSize: 13,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar
                dataKey="Basic"
                name="Basic"
                fill="#6366f1"
                radius={[3, 3, 0, 0]}
              />
              <Bar
                dataKey="Pro"
                name="Pro"
                fill="#8b5cf6"
                radius={[3, 3, 0, 0]}
              />
              <Bar
                dataKey="Enterprise"
                name="Enterprise"
                fill="#4338ca"
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* 신규 가입 vs 해지 */}
        <div className={styles.chartCard}>
          <h2 className={styles.chartTitle}>신규 가입 vs 해지</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart
              data={signupChurn}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--color-border)"
                vertical={false}
              />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 12, fill: 'var(--color-text-secondary)' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  background: 'var(--color-bg)',
                  border: '0.5px solid var(--color-border)',
                  borderRadius: 8,
                  fontSize: 13,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="신규" fill="#22c55e" radius={[3, 3, 0, 0]} />
              <Bar dataKey="해지" fill="#ef4444" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 플랜 전환 현황 */}
      <div className={styles.chartCard}>
        <h2 className={styles.chartTitle}>플랜 전환 현황</h2>
        <div className={styles.transitionWrap}>
          {planTransition.map((item) => (
            <div key={item.label} className={styles.transitionItem}>
              <div className={styles.transitionBar}>
                <div
                  className={styles.transitionFill}
                  style={{
                    width: `${(item.value / 48) * 100}%`,
                    background: item.color,
                  }}
                />
              </div>
              <div className={styles.transitionInfo}>
                <span className={styles.transitionLabel}>{item.label}</span>
                <span className={styles.transitionValue}>{item.value}건</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
