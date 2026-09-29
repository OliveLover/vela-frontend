import { MdAttachMoney, MdCalendarToday, MdWarning } from 'react-icons/md'
import styles from './DashboardPage.module.css'

const todayAllBookings = [
  {
    booking_id: '1',
    start_time: '10:00',
    end_time: '11:00',
    customer_name: '김민지',
    service_name: '커트',
    staff_name: '김매니저',
    status: 'confirmed',
  },
  {
    booking_id: '2',
    start_time: '10:30',
    end_time: '12:30',
    customer_name: '이수진',
    service_name: '염색',
    staff_name: '이스태프',
    status: 'paid',
  },
  {
    booking_id: '3',
    start_time: '11:00',
    end_time: '12:00',
    customer_name: '홍길동',
    service_name: '커트',
    staff_name: '김매니저',
    status: 'unpaid',
  },
  {
    booking_id: '4',
    start_time: '14:00',
    end_time: '16:30',
    customer_name: '박지현',
    service_name: '파마',
    staff_name: '박스태프',
    status: 'confirmed',
  },
  {
    booking_id: '5',
    start_time: '15:00',
    end_time: '16:00',
    customer_name: '최지원',
    service_name: '커트',
    staff_name: '이스태프',
    status: 'noshow',
  },
  {
    booking_id: '6',
    start_time: '13:00',
    end_time: '14:00',
    customer_name: '강지수',
    service_name: '커트',
    staff_name: '김매니저',
    status: 'cancelled',
  },
]

const myBookings = todayAllBookings.filter((b) => b.staff_name === '김매니저')

const staffSummary = [
  { name: '김매니저', total: 3, done: 1 },
  { name: '이스태프', total: 2, done: 1 },
  { name: '박스태프', total: 1, done: 0 },
]

const statusLabel: Record<string, string> = {
  confirmed: '예약',
  paid: '결제',
  unpaid: '미수금',
  cancelled: '취소',
  noshow: '노쇼',
}

const statusColor: Record<string, string> = {
  confirmed: '#6366f1',
  paid: '#22c55e',
  unpaid: '#d97706',
  cancelled: '#9ca3af',
  noshow: '#ef4444',
}

function formatTime(time: string) {
  const [h, m] = time.split(':')
  const hour = Number(h)
  return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}:${m}`
}

function formatPrice(amount: number) {
  if (amount >= 10000) return `${(amount / 10000).toFixed(0)}만원`
  return `${amount.toLocaleString()}원`
}

// 통계 계산
function calcStats(bookings: typeof todayAllBookings) {
  return {
    confirmed: bookings.filter((b) => b.status === 'confirmed').length,
    paid: bookings.filter((b) => b.status === 'paid').length,
    unpaid: bookings.filter((b) => b.status === 'unpaid').length,
    cancelled: bookings.filter((b) => b.status === 'cancelled').length,
    noshow: bookings.filter((b) => b.status === 'noshow').length,
    total: bookings.length,
  }
}

// 상태 칩
function StatusChips({ stats }: { stats: ReturnType<typeof calcStats> }) {
  return (
    <div className={styles.statusChips}>
      <div className={styles.statusChip}>
        <span
          className={styles.chipDot}
          style={{ background: statusColor.confirmed }}
        />
        <span className={styles.chipLabel}>예약</span>
        <span className={styles.chipCount}>{stats.confirmed}건</span>
      </div>
      <div className={styles.statusChip}>
        <span
          className={styles.chipDot}
          style={{ background: statusColor.paid }}
        />
        <span className={styles.chipLabel}>결제</span>
        <span className={styles.chipCount}>{stats.paid}건</span>
      </div>
      <div className={styles.statusChip}>
        <span
          className={styles.chipDot}
          style={{ background: statusColor.unpaid }}
        />
        <span className={styles.chipLabel}>미수금</span>
        <span
          className={`${styles.chipCount} ${stats.unpaid > 0 ? styles.chipUnpaid : ''}`}
        >
          {stats.unpaid}건
        </span>
      </div>
      <div className={styles.statusChip}>
        <span
          className={styles.chipDot}
          style={{ background: statusColor.cancelled }}
        />
        <span className={styles.chipLabel}>취소</span>
        <span className={styles.chipCount}>{stats.cancelled}건</span>
      </div>
      <div className={styles.statusChip}>
        <span
          className={styles.chipDot}
          style={{ background: statusColor.noshow }}
        />
        <span className={styles.chipLabel}>노쇼</span>
        <span
          className={`${styles.chipCount} ${stats.noshow > 0 ? styles.chipNoshow : ''}`}
        >
          {stats.noshow}건
        </span>
      </div>
    </div>
  )
}

function Dashboard() {
  const totalCount = todayAllBookings.length
  const doneCount = todayAllBookings.filter(
    (b) =>
      b.status === 'paid' ||
      b.status === 'unpaid' ||
      b.status === 'cancelled' ||
      b.status === 'noshow'
  ).length
  const progressPercent =
    totalCount === 0 ? 0 : Math.round((doneCount / totalCount) * 100)
  const todaySales = 180000
  const todayUnpaid = 30000
  const allStats = calcStats(todayAllBookings)

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>대시보드</h1>
          <p className={styles.subtitle}>오늘 매장 현황을 확인합니다</p>
        </div>
      </div>

      {/* 요약 카드 */}
      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon} style={{ background: '#eef2ff' }}>
            <MdCalendarToday size={20} style={{ color: '#6366f1' }} />
          </div>
          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>오늘 전체 예약</span>
            <span className={styles.summaryValue}>{totalCount}건</span>
          </div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon} style={{ background: '#eef2ff' }}>
            <MdCalendarToday size={20} style={{ color: '#6366f1' }} />
          </div>
          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>내 예약</span>
            <span className={styles.summaryValue}>{myBookings.length}건</span>
          </div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon} style={{ background: '#f0fdf4' }}>
            <MdAttachMoney size={20} style={{ color: '#22c55e' }} />
          </div>
          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>오늘 매출</span>
            <span className={styles.summaryValue}>
              {formatPrice(todaySales)}
            </span>
          </div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon} style={{ background: '#fef3c7' }}>
            <MdWarning size={20} style={{ color: '#d97706' }} />
          </div>
          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>미수금</span>
            <span className={styles.summaryValue} style={{ color: '#d97706' }}>
              {formatPrice(todayUnpaid)}
            </span>
          </div>
        </div>
      </div>

      {/* 진행률 + 상태 칩 */}
      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTitle}>오늘 진행률</span>
          <span className={styles.sectionSub}>
            {doneCount}/{totalCount}건 완료
          </span>
        </div>
        <div className={styles.progressBar}>
          <div
            className={styles.progressFill}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className={styles.progressDetail}>
          <span>{progressPercent}% 완료</span>
          <span>남은 예약 {allStats.confirmed}건</span>
        </div>

        <StatusChips stats={allStats} />

        {/* 스태프별 현황 */}
        <div className={styles.staffGrid}>
          {staffSummary.map((s) => (
            <div key={s.name} className={styles.staffCard}>
              <div className={styles.staffAvatar}>{s.name[0]}</div>
              <div className={styles.staffInfo}>
                <span className={styles.staffName}>{s.name}</span>
                <span className={styles.staffMeta}>
                  {s.done}/{s.total}건
                </span>
              </div>
              <div className={styles.staffMiniBar}>
                <div
                  className={styles.staffMiniFill}
                  style={{
                    width:
                      s.total === 0 ? '0%' : `${(s.done / s.total) * 100}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.bottomGrid}>
        {/* 오늘 전체 예약 */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTitle}>오늘 전체 예약</span>
            <span className={styles.sectionSub}>{totalCount}건</span>
          </div>
          <div className={styles.bookingList}>
            {todayAllBookings.map((b) => (
              <div
                key={b.booking_id}
                className={styles.bookingItem}
                style={{ borderLeftColor: statusColor[b.status] }}
              >
                <div className={styles.bookingTime}>
                  <span className={styles.bookingStart}>
                    {formatTime(b.start_time)}
                  </span>
                  <span className={styles.bookingEnd}>
                    {formatTime(b.end_time)}
                  </span>
                </div>
                <div className={styles.bookingInfo}>
                  <span className={styles.bookingCustomer}>
                    {b.customer_name}
                  </span>
                  <span className={styles.bookingMeta}>
                    {b.service_name} · {b.staff_name}
                  </span>
                </div>
                <span
                  className={styles.bookingStatus}
                  style={{ color: statusColor[b.status] }}
                >
                  {statusLabel[b.status]}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 내 예약 */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTitle}>내 예약</span>
            <span className={styles.sectionSub}>{myBookings.length}건</span>
          </div>
          <StatusChips stats={calcStats(myBookings)} />
          <div className={styles.bookingList}>
            {myBookings.length === 0 ? (
              <p className={styles.empty}>시술자로 배정된 예약이 없습니다</p>
            ) : (
              myBookings.map((b) => (
                <div
                  key={b.booking_id}
                  className={styles.bookingItem}
                  style={{ borderLeftColor: statusColor[b.status] }}
                >
                  <div className={styles.bookingTime}>
                    <span className={styles.bookingStart}>
                      {formatTime(b.start_time)}
                    </span>
                    <span className={styles.bookingEnd}>
                      {formatTime(b.end_time)}
                    </span>
                  </div>
                  <div className={styles.bookingInfo}>
                    <span className={styles.bookingCustomer}>
                      {b.customer_name}
                    </span>
                    <span className={styles.bookingMeta}>{b.service_name}</span>
                  </div>
                  <span
                    className={styles.bookingStatus}
                    style={{ color: statusColor[b.status] }}
                  >
                    {statusLabel[b.status]}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── 메인 컴포넌트 ────────────────────────────
export default function DashboardPage() {
  return <Dashboard />
}
