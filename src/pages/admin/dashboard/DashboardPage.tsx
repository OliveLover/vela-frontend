import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import styles from './DashboardPage.module.css'

// ─── 더미 데이터 ────────────────────────────────
const summaryCards = [
  { label: '전체 브랜드', value: '48', change: '+3', changeType: 'up' },
  { label: '활성 구독', value: '41', change: '+2', changeType: 'up' },
  {
    label: '이번 달 매출',
    value: '₩1,892,000',
    change: '+12%',
    changeType: 'up',
  },
  { label: '만료 임박 (7일)', value: '3', change: '', changeType: 'warn' },
]

const monthlyRevenue = [
  { month: '12월', revenue: 1200000 },
  { month: '1월', revenue: 1450000 },
  { month: '2월', revenue: 1320000 },
  { month: '3월', revenue: 1600000 },
  { month: '4월', revenue: 1750000 },
  { month: '5월', revenue: 1892000 },
]

const planDistribution = [
  { name: 'Free', value: 12, color: '#9ca3af' },
  { name: 'Basic', value: 22, color: '#6366f1' },
  { name: 'Pro', value: 11, color: '#8b5cf6' },
  { name: 'Enterprise', value: 3, color: '#4338ca' },
]

const recentBrands = [
  {
    brand_id: '1',
    name: '강남헤어샵',
    plan: 'Basic',
    created_at: '2026-05-23',
  },
  { brand_id: '2', name: '홍대네일', plan: 'Free', created_at: '2026-05-21' },
  {
    brand_id: '3',
    name: '뷰티살롱 잠실',
    plan: 'Pro',
    created_at: '2026-05-20',
  },
  {
    brand_id: '4',
    name: '강서미용실',
    plan: 'Basic',
    created_at: '2026-05-19',
  },
]

const expiringSubscriptions = [
  {
    brand_id: '1',
    name: '헤어샵 강남',
    plan: 'Basic',
    expires_at: '2026-05-27',
    daysLeft: 2,
  },
  {
    brand_id: '2',
    name: '뷰티살롱',
    plan: 'Pro',
    expires_at: '2026-05-29',
    daysLeft: 4,
  },
  {
    brand_id: '3',
    name: '네일아트',
    plan: 'Basic',
    expires_at: '2026-05-31',
    daysLeft: 6,
  },
]

function formatRevenue(value: number) {
  return `₩${(value / 10000).toFixed(0)}만`
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('ko-KR', {
    month: 'long',
    day: 'numeric',
  })
}

const planBadgeClass: Record<string, string> = {
  Free: styles.planFree,
  Basic: styles.planBasic,
  Pro: styles.planPro,
  Enterprise: styles.planEnterprise,
}

export default function DashboardPage() {
  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <h1 className={styles.title}>대시보드</h1>
        <p className={styles.subtitle}>플랫폼 현황을 한눈에 확인하세요</p>
      </div>

      {/* ─── 요약 카드 ─── */}
      <div className={styles.summaryGrid}>
        {summaryCards.map((card) => (
          <div key={card.label} className={styles.summaryCard}>
            <span className={styles.summaryLabel}>{card.label}</span>
            <span className={styles.summaryValue}>{card.value}</span>
            {card.change && (
              <span
                className={
                  card.changeType === 'up'
                    ? styles.changeUp
                    : card.changeType === 'warn'
                      ? styles.changeWarn
                      : styles.changeDown
                }
              >
                {card.change}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* ─── 차트 영역 ─── */}
      <div className={styles.chartGrid}>
        {/* 월별 매출 */}
        <div className={styles.chartCard}>
          <h2 className={styles.chartTitle}>월별 매출</h2>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart
              data={monthlyRevenue}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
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
                tickFormatter={formatRevenue}
                tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
                axisLine={false}
                tickLine={false}
                width={50}
              />
              <Tooltip
                formatter={(value) => [
                  `₩${(value as number).toLocaleString()}`,
                  '매출',
                ]}
                contentStyle={{
                  background: 'var(--color-bg)',
                  border: '0.5px solid var(--color-border)',
                  borderRadius: 8,
                  fontSize: 13,
                }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#6366f1"
                strokeWidth={2}
                fill="url(#revenueGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* 플랜 분포 */}
        <div className={styles.chartCard}>
          <h2 className={styles.chartTitle}>플랜별 구독 분포</h2>
          <div className={styles.pieWrap}>
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie
                  data={planDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {planDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [`${value as number}개`, '']}
                  contentStyle={{
                    background: 'var(--color-bg)',
                    border: '0.5px solid var(--color-border)',
                    borderRadius: 8,
                    fontSize: 13,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className={styles.pieLegend}>
              {planDistribution.map((item) => (
                <div key={item.name} className={styles.legendItem}>
                  <span
                    className={styles.legendDot}
                    style={{ background: item.color }}
                  />
                  <span className={styles.legendName}>{item.name}</span>
                  <span className={styles.legendValue}>{item.value}개</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ─── 하단 목록 ─── */}
      <div className={styles.listGrid}>
        {/* 최근 가입 브랜드 */}
        <div className={styles.listCard}>
          <h2 className={styles.listTitle}>최근 가입 브랜드</h2>
          <div className={styles.listItems}>
            {recentBrands.map((brand) => (
              <div key={brand.brand_id} className={styles.listItem}>
                <div className={styles.listItemLeft}>
                  <span className={styles.listItemName}>{brand.name}</span>
                  <span className={styles.listItemSub}>
                    {formatDate(brand.created_at)}
                  </span>
                </div>
                <span
                  className={`${styles.planBadge} ${planBadgeClass[brand.plan]}`}
                >
                  {brand.plan}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 만료 임박 구독 */}
        <div className={styles.listCard}>
          <h2 className={styles.listTitle}>만료 임박 구독</h2>
          <div className={styles.listItems}>
            {expiringSubscriptions.map((sub) => (
              <div key={sub.brand_id} className={styles.listItem}>
                <div className={styles.listItemLeft}>
                  <span className={styles.listItemName}>{sub.name}</span>
                  <span className={styles.listItemSub}>
                    {formatDate(sub.expires_at)} 만료
                  </span>
                </div>
                <span
                  className={`${styles.daysLeft} ${sub.daysLeft <= 3 ? styles.daysLeftUrgent : styles.daysLeftWarn}`}
                >
                  {sub.daysLeft}일 남음
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
