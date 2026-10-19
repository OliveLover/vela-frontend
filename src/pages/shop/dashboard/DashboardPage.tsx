import { useStaffDashboard } from '../../../features/dashboard/api/useDashboard.ts'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import OwnerDashboardPage from '../../owner/dashboard/DashboardPage.tsx'
import styles from './DashboardPage.module.css'

const statusLabel: Record<string, string> = {
  confirmed: '예약',
  in_progress: '시술중',
  paid: '수납',
  unpaid: '미수금',
  cancelled: '취소',
  noshow: '노쇼',
  refunded: '환불',
}

const statusColor: Record<string, string> = {
  confirmed: '#6366f1',
  in_progress: '#0ea5e9',
  paid: '#22c55e',
  unpaid: '#d97706',
  cancelled: '#9ca3af',
  noshow: '#ef4444',
  refunded: '#9ca3af',
}

function formatTime(time: string) {
  const [h, m] = time.split(':')
  const hour = Number(h)
  return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}:${m}`
}

// STAFF는 매장 전체 매출/미수금 같은 민감한 집계는 안 보여주고, 본인이 담당한 오늘 예약/상담만
// 보여줌(2026-10-19 — 이전엔 로그인한 사람과 무관한 하드코딩 목업 데이터였음)
function StaffDashboard() {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const { data, isLoading } = useStaffDashboard(userId)

  if (isLoading || !data) {
    return (
      <div className={styles.pageLoader}>
        <Spinner />
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>대시보드</h1>
          <p className={styles.subtitle}>오늘 내 일정을 확인합니다</p>
        </div>
      </div>

      <div className={styles.bottomGrid}>
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTitle}>오늘 내 예약</span>
            <span className={styles.sectionSub}>{data.today_bookings.length}건</span>
          </div>
          <div className={styles.cardScrollArea}>
            <div className={styles.bookingList}>
              {data.today_bookings.length === 0 ? (
                <p className={styles.empty}>오늘 배정된 예약이 없어요</p>
              ) : (
                data.today_bookings.map((b) => (
                  <div
                    key={b.booking_id}
                    className={styles.bookingItem}
                    style={{ borderLeftColor: statusColor[b.status] ?? '#9ca3af' }}
                  >
                    <div className={styles.bookingTime}>
                      <span className={styles.bookingStart}>{formatTime(b.start_time)}</span>
                      <span className={styles.bookingEnd}>{formatTime(b.end_time)}</span>
                    </div>
                    <div className={styles.bookingInfo}>
                      <span className={styles.bookingCustomer}>{b.customer_name}</span>
                      {b.service_name && <span className={styles.bookingMeta}>{b.service_name}</span>}
                    </div>
                    <span className={styles.bookingStatus} style={{ color: statusColor[b.status] ?? '#9ca3af' }}>
                      {statusLabel[b.status] ?? b.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTitle}>오늘 내 상담</span>
            <span className={styles.sectionSub}>{data.today_consultations.length}건</span>
          </div>
          <div className={styles.cardScrollArea}>
            <div className={styles.bookingList}>
              {data.today_consultations.length === 0 ? (
                <p className={styles.empty}>오늘 배정된 상담이 없어요</p>
              ) : (
                data.today_consultations.map((c) => (
                  <div
                    key={c.consultation_id}
                    className={styles.bookingItem}
                    style={{ borderLeftColor: statusColor[c.status] ?? '#9ca3af' }}
                  >
                    <div className={styles.bookingTime}>
                      <span className={styles.bookingStart}>{formatTime(c.start_time)}</span>
                      <span className={styles.bookingEnd}>{formatTime(c.end_time)}</span>
                    </div>
                    <div className={styles.bookingInfo}>
                      <span className={styles.bookingCustomer}>{c.customer_name}</span>
                    </div>
                    <span className={styles.bookingStatus} style={{ color: statusColor[c.status] ?? '#9ca3af' }}>
                      {statusLabel[c.status] ?? c.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// MANAGER는 사장님을 대신해 매장을 운영하는 역할이라 OWNER 대시보드를 그대로 재사용(2026-10-19)
export default function DashboardPage() {
  const { user } = useAuthStore()
  const role = user ? getActiveShop(user)?.role : undefined

  if (role === 'MANAGER') {
    return <OwnerDashboardPage />
  }
  return <StaffDashboard />
}
