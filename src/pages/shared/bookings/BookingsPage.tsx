import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  MdAdd,
  MdChevronLeft,
  MdChevronRight,
  MdClose,
  MdFilterList,
  MdKeyboardArrowDown,
} from 'react-icons/md'
import Calendar from '../../../components/ui/calendar/Calendar.tsx'
import BookingFormModal from './BookingFormModal.tsx'
import styles from './BookingsPage.module.css'
import PaymentModal from './PaymentModal.tsx'

export type BookingStatus =
  | 'confirmed'
  | 'paid'
  | 'unpaid'
  | 'cancelled'
  | 'noshow'

export interface Booking {
  booking_id: string
  date: string
  start_time: string
  end_time: string
  customer_name: string
  service_name: string
  staff_name: string
  status: BookingStatus
  memo?: string
  amount?: number
  paid_amount?: number
  payment_method?: 'cash' | 'card' | 'transfer'
}

const statusLabel: Record<BookingStatus, string> = {
  confirmed: '예약',
  paid: '결제',
  unpaid: '미수금',
  cancelled: '취소',
  noshow: '노쇼',
}

const statusColor: Record<BookingStatus, string> = {
  confirmed: '#6366f1',
  paid: '#22c55e',
  unpaid: '#d97706',
  cancelled: '#9ca3af',
  noshow: '#ef4444',
}

const STAFF_LIST = ['전체', '김매니저', '이스태프', '박스태프']
const SERVICE_LIST = ['전체', '커트', '염색', '파마', '클리닉']

const dummyBookings: Booking[] = [
  {
    booking_id: '1',
    date: '2026-05-27',
    start_time: '10:00',
    end_time: '11:00',
    customer_name: '김민지',
    service_name: '커트',
    staff_name: '김매니저',
    status: 'confirmed',
  },
  {
    booking_id: '2',
    date: '2026-05-27',
    start_time: '10:30',
    end_time: '12:30',
    customer_name: '이수진',
    service_name: '염색',
    staff_name: '이스태프',
    status: 'paid',
    amount: 80000,
    paid_amount: 80000,
    payment_method: 'card',
  },
  {
    booking_id: '3',
    date: '2026-05-27',
    start_time: '14:00',
    end_time: '16:30',
    customer_name: '박지현',
    service_name: '파마',
    staff_name: '박스태프',
    status: 'paid',
    amount: 100000,
    paid_amount: 100000,
    payment_method: 'cash',
  },
  {
    booking_id: '4',
    date: '2026-05-27',
    start_time: '11:00',
    end_time: '12:00',
    customer_name: '홍길동',
    service_name: '커트',
    staff_name: '김매니저',
    status: 'unpaid',
    amount: 30000,
    paid_amount: 0,
  },
  {
    booking_id: '5',
    date: '2026-05-28',
    start_time: '10:00',
    end_time: '11:00',
    customer_name: '최지원',
    service_name: '커트',
    staff_name: '이스태프',
    status: 'confirmed',
  },
  {
    booking_id: '6',
    date: '2026-05-28',
    start_time: '13:00',
    end_time: '14:00',
    customer_name: '강지수',
    service_name: '커트',
    staff_name: '김매니저',
    status: 'noshow',
  },
  {
    booking_id: '7',
    date: '2026-05-29',
    start_time: '11:00',
    end_time: '12:00',
    customer_name: '정민수',
    service_name: '커트',
    staff_name: '박스태프',
    status: 'cancelled',
  },
]

type PcView = 'day' | 'week'
type MobileTab = 'today' | 'upcoming' | 'all'

const START_HOUR = 8
const END_HOUR = 23
const TOTAL_MINUTES = (END_HOUR - START_HOUR) * 60

function timeToPercent(time: string) {
  const [h, m] = time.split(':').map(Number)
  return (((h - START_HOUR) * 60 + m) / TOTAL_MINUTES) * 100
}

function durationToPercent(start: string, end: string) {
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  return (((eh - sh) * 60 + (em - sm)) / TOTAL_MINUTES) * 100
}

function formatTime(time: string) {
  const [h, m] = time.split(':')
  const hour = Number(h)
  return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}:${m}`
}

function formatPrice(amount: number) {
  return `₩${amount.toLocaleString()}`
}

function formatDateShort(date: string) {
  return new Date(date).toLocaleDateString('ko-KR', {
    month: 'long',
    day: 'numeric',
  })
}

function formatDateFull(date: string) {
  return new Date(date).toLocaleDateString('ko-KR', {
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  })
}

function todayStr() {
  return new Date().toISOString().split('T')[0]
}

function getWeekDates(baseDate: string) {
  const base = new Date(baseDate)
  const day = base.getDay()
  const diff = day === 0 ? -6 : 1 - day
  const monday = new Date(base)
  monday.setDate(base.getDate() + diff)
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    return d.toISOString().split('T')[0]
  })
}

const HOUR_LABELS = Array.from(
  { length: END_HOUR - START_HOUR + 1 },
  (_, i) => {
    if (i === 0) return ''
    const h = START_HOUR + i
    return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시`
  }
)

function CalendarModal({
  isOpen,
  onClose,
  onDateSelect,
  events,
}: {
  isOpen: boolean
  onClose: () => void
  onDateSelect: (date: string) => void
  events: { date: string; count: number }[]
}) {
  useEffect(() => {
    if (!isOpen) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [isOpen])

  if (!isOpen) return null

  return createPortal(
    <div className={styles.calModalOverlay} onClick={onClose}>
      <div className={styles.calModal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.calModalHeader}>
          <span className={styles.calModalTitle}>날짜 선택</span>
          <button className={styles.calModalClose} onClick={onClose}>
            <MdClose size={20} />
          </button>
        </div>
        <Calendar
          events={events}
          onDateClick={(date) => {
            onDateSelect(date)
            onClose()
          }}
        />
      </div>
    </div>,
    document.body
  )
}

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>(dummyBookings)
  const [formModalOpen, setFormModalOpen] = useState(false)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null)
  const [calModalOpen, setCalModalOpen] = useState(false)
  const [pcView, setPcView] = useState<PcView>('day')
  const [selectedDate, setSelectedDate] = useState(todayStr())
  const [weekBase, setWeekBase] = useState(todayStr())
  const [selectedStaff, setSelectedStaff] = useState(STAFF_LIST[1])
  const [mobileTab, setMobileTab] = useState<MobileTab>('today')
  const [mobileSelectedDate, setMobileSelectedDate] = useState<string | null>(
    null
  )
  const [now, setNow] = useState(new Date())
  const [showFilter, setShowFilter] = useState(false)
  const [filterStaff, setFilterStaff] = useState('전체')
  const [filterService, setFilterService] = useState('전체')

  const today = todayStr()

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const nowPercent = timeToPercent(
    `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  )
  const isNowVisible = now.getHours() >= START_HOUR && now.getHours() < END_HOUR
  const weekDates = getWeekDates(weekBase)

  const calendarEvents = Object.entries(
    bookings.reduce<Record<string, number>>((acc, b) => {
      acc[b.date] = (acc[b.date] ?? 0) + 1
      return acc
    }, {})
  ).map(([date, count]) => ({ date, count }))

  // 필터 적용
  const applyFilter = (list: Booking[]) =>
    list.filter((b) => {
      if (filterStaff !== '전체' && b.staff_name !== filterStaff) return false
      if (filterService !== '전체' && b.service_name !== filterService)
        return false
      return true
    })

  // 통계 (선택 날짜 기준)
  const dayBookingsAll = bookings.filter((b) => b.date === selectedDate)
  const stats = {
    confirmed: dayBookingsAll.filter((b) => b.status === 'confirmed').length,
    paid: dayBookingsAll.filter((b) => b.status === 'paid').length,
    paidAmount: dayBookingsAll
      .filter((b) => b.status === 'paid')
      .reduce((s, b) => s + (b.paid_amount ?? 0), 0),
    unpaidAmount: dayBookingsAll
      .filter((b) => b.status === 'unpaid')
      .reduce((s, b) => s + ((b.amount ?? 0) - (b.paid_amount ?? 0)), 0),
    cancelled: dayBookingsAll.filter((b) => b.status === 'cancelled').length,
    noshow: dayBookingsAll.filter((b) => b.status === 'noshow').length,
  }

  const handleDateSelect = (date: string) => {
    setSelectedDate(date)
    setWeekBase(date)
    setMobileSelectedDate(date)
  }

  const handleFormSave = (data: Omit<Booking, 'booking_id'>) => {
    if (editingBooking) {
      setBookings((prev) =>
        prev.map((b) =>
          b.booking_id === editingBooking.booking_id ? { ...b, ...data } : b
        )
      )
    } else {
      setBookings((prev) => [
        ...prev,
        { ...data, booking_id: String(Date.now()) },
      ])
    }
    setFormModalOpen(false)
    setEditingBooking(null)
  }

  const handleStatusChange = (bookingId: string, status: BookingStatus) => {
    if (status === 'paid' || status === 'unpaid') {
      const booking = bookings.find((b) => b.booking_id === bookingId)
      if (booking) {
        setEditingBooking(booking)
        setPaymentModalOpen(true)
      }
      return
    }
    setBookings((prev) =>
      prev.map((b) => (b.booking_id === bookingId ? { ...b, status } : b))
    )
  }

  const handlePaymentConfirm = (
    bookingId: string,
    data: {
      amount: number
      paid_amount: number
      payment_method: 'cash' | 'card' | 'transfer' | 'unpaid'
    }
  ) => {
    const status: BookingStatus =
      data.payment_method === 'unpaid' ? 'unpaid' : 'paid'
    setBookings((prev) =>
      prev.map((b) =>
        b.booking_id === bookingId
          ? {
              ...b,
              status,
              amount: data.amount,
              paid_amount: data.paid_amount,
              payment_method:
                data.payment_method === 'unpaid'
                  ? undefined
                  : data.payment_method,
            }
          : b
      )
    )
    setPaymentModalOpen(false)
    setEditingBooking(null)
  }

  const handleDelete = (bookingId: string) => {
    setBookings((prev) => prev.filter((b) => b.booking_id !== bookingId))
  }

  const mobileFiltered = applyFilter(
    (() => {
      const base = mobileSelectedDate
        ? bookings.filter((b) => b.date === mobileSelectedDate)
        : mobileTab === 'today'
          ? bookings.filter((b) => b.date === today)
          : mobileTab === 'upcoming'
            ? bookings.filter(
                (b) => b.date >= today && b.status === 'confirmed'
              )
            : bookings
      return base.sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.start_time.localeCompare(b.start_time)
      )
    })()
  )

  const groupedByDate = mobileFiltered.reduce<Record<string, Booking[]>>(
    (acc, b) => {
      if (!acc[b.date]) acc[b.date] = []
      acc[b.date].push(b)
      return acc
    },
    {}
  )

  const staffColumnsFiltered = STAFF_LIST.filter((s) => s !== '전체').filter(
    (s) => filterStaff === '전체' || s === filterStaff
  )

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>예약 관리</h1>
          <p className={styles.subtitle}>매장 예약을 관리합니다</p>
        </div>
        <div className={styles.headerActions}>
          {pcView === 'day' && (
            <button
              className={`${styles.filterBtn} ${showFilter ? styles.filterBtnActive : ''}`}
              onClick={() => setShowFilter(!showFilter)}
            >
              <MdFilterList size={16} />
              필터
            </button>
          )}
          <button
            className={styles.addBtn}
            onClick={() => {
              setEditingBooking(null)
              setFormModalOpen(true)
            }}
          >
            <MdAdd size={18} />
            예약 추가
          </button>
        </div>
      </div>

      {/* 필터 */}
      {showFilter && pcView === 'day' && (
        <div className={styles.filterWrap}>
          <div className={styles.filterHeader}>
            <span className={styles.filterTitle}>필터</span>
            <button
              className={styles.filterResetBtn}
              onClick={() => {
                setPcView('week')
                setShowFilter(false)
                setFilterStaff('전체')
                setFilterService('전체')
              }}
            >
              초기화
            </button>
          </div>
          <div className={styles.filterRow}>
            <div className={styles.filterField}>
              <label className={styles.filterLabel}>직원</label>
              <select
                className={styles.filterInput}
                value={filterStaff}
                onChange={(e) => setFilterStaff(e.target.value)}
              >
                {STAFF_LIST.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className={styles.filterField}>
              <label className={styles.filterLabel}>서비스</label>
              <select
                className={styles.filterInput}
                value={filterService}
                onChange={(e) => setFilterService(e.target.value)}
              >
                {SERVICE_LIST.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* ─── PC ─────────────────────────────────── */}
      <div className={styles.pcOnly}>
        <div className={styles.pcToolbar}>
          <div className={styles.pcToolbarLeft}>
            <div className={styles.viewToggle}>
              <button
                className={`${styles.viewBtn} ${pcView === 'day' ? styles.viewBtnActive : ''}`}
                onClick={() => setPcView('day')}
              >
                일간
              </button>
              <button
                className={`${styles.viewBtn} ${pcView === 'week' ? styles.viewBtnActive : ''}`}
                onClick={() => setPcView('week')}
              >
                주간
              </button>
            </div>

            {pcView === 'day' && (
              <div className={styles.dateNav}>
                <button
                  className={styles.navBtn}
                  onClick={() => {
                    const d = new Date(selectedDate)
                    d.setDate(d.getDate() - 1)
                    setSelectedDate(d.toISOString().split('T')[0])
                  }}
                >
                  <MdChevronLeft size={18} />
                </button>
                <button
                  className={styles.dateNavTitle}
                  onClick={() => setCalModalOpen(true)}
                >
                  {formatDateFull(selectedDate)}
                </button>
                <button
                  className={styles.navBtn}
                  onClick={() => {
                    const d = new Date(selectedDate)
                    d.setDate(d.getDate() + 1)
                    setSelectedDate(d.toISOString().split('T')[0])
                  }}
                >
                  <MdChevronRight size={18} />
                </button>
              </div>
            )}

            {pcView === 'week' && (
              <div className={styles.dateNav}>
                <button
                  className={styles.navBtn}
                  onClick={() => {
                    const d = new Date(weekBase)
                    d.setDate(d.getDate() - 7)
                    setWeekBase(d.toISOString().split('T')[0])
                  }}
                >
                  <MdChevronLeft size={18} />
                </button>
                <button
                  className={styles.dateNavTitle}
                  onClick={() => setCalModalOpen(true)}
                >
                  {formatDateShort(weekDates[0])} ~{' '}
                  {formatDateShort(weekDates[6])}
                </button>
                <button
                  className={styles.navBtn}
                  onClick={() => {
                    const d = new Date(weekBase)
                    d.setDate(d.getDate() + 7)
                    setWeekBase(d.toISOString().split('T')[0])
                  }}
                >
                  <MdChevronRight size={18} />
                </button>
              </div>
            )}

            <button
              className={styles.todayBtn}
              onClick={() => {
                setSelectedDate(today)
                setWeekBase(today)
              }}
            >
              오늘
            </button>
          </div>

          {pcView === 'week' && (
            <select
              className={styles.staffSelect}
              value={selectedStaff}
              onChange={(e) => setSelectedStaff(e.target.value)}
            >
              {STAFF_LIST.filter((s) => s !== '전체').map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* 통계 카드 — 일간 뷰에서만 */}
        {pcView === 'day' && (
          <>
            {/* 진행률 게이지 */}
            <div className={styles.progressWrap}>
              <div className={styles.progressHeader}>
                <span className={styles.progressLabel}>오늘 업무 진행률</span>
                <span className={styles.progressPercent}>
                  {dayBookingsAll.length === 0
                    ? 0
                    : Math.round(
                        (dayBookingsAll.filter((b) => b.status !== 'confirmed')
                          .length /
                          dayBookingsAll.length) *
                          100
                      )}
                  %
                </span>
              </div>
              <div className={styles.progressBar}>
                <div
                  className={styles.progressFill}
                  style={{
                    width:
                      dayBookingsAll.length === 0
                        ? '0%'
                        : `${(dayBookingsAll.filter((b) => b.status !== 'confirmed').length / dayBookingsAll.length) * 100}%`,
                  }}
                />
              </div>
              <div className={styles.progressDetail}>
                <span>전체 {dayBookingsAll.length}건</span>
                <span>남은 예약 {stats.confirmed}건</span>
              </div>
            </div>

            {/* 통계 카드 — 미수금 분리 */}
            <div className={styles.statsGrid}>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>예약</span>
                <span className={styles.statValue}>{stats.confirmed}건</span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>결제</span>
                <span className={`${styles.statValue} ${styles.statPaid}`}>
                  {stats.paid}건
                </span>
                <span className={styles.statSub}>
                  {formatPrice(stats.paidAmount)}
                </span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>미수금</span>
                <span className={`${styles.statValue} ${styles.statUnpaidVal}`}>
                  {dayBookingsAll.filter((b) => b.status === 'unpaid').length}건
                </span>
                <span className={styles.statSub}>
                  {formatPrice(stats.unpaidAmount)}
                </span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>취소</span>
                <span className={`${styles.statValue} ${styles.statCancelled}`}>
                  {stats.cancelled}건
                </span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>노쇼</span>
                <span className={`${styles.statValue} ${styles.statNoshow}`}>
                  {stats.noshow}건
                </span>
              </div>
            </div>
          </>
        )}

        {/* 일간 뷰 */}
        {pcView === 'day' && (
          <div className={styles.scheduleWrap}>
            <div className={styles.staffHeader}>
              <div className={styles.timeLabelSpacer} />
              {staffColumnsFiltered.map((staff) => (
                <div key={staff} className={styles.staffHeaderCell}>
                  {staff}
                </div>
              ))}
            </div>
            <div className={styles.dayGridWrap}>
              <div className={styles.timeLabels}>
                {HOUR_LABELS.map((label, i) => (
                  <div
                    key={i}
                    className={styles.timeLabel}
                    style={{ top: `${(i / (END_HOUR - START_HOUR)) * 100}%` }}
                  >
                    {label}
                  </div>
                ))}
              </div>
              {staffColumnsFiltered.map((staff) => {
                const staffBookings = applyFilter(
                  bookings.filter(
                    (b) => b.date === selectedDate && b.staff_name === staff
                  )
                )
                return (
                  <div key={staff} className={styles.staffColumn}>
                    {HOUR_LABELS.map((_, i) => (
                      <div
                        key={i}
                        className={styles.gridLine}
                        style={{
                          top: `${(i / (END_HOUR - START_HOUR)) * 100}%`,
                        }}
                      />
                    ))}
                    {staffBookings.map((b) => (
                      <div
                        key={b.booking_id}
                        className={styles.bookingBlock}
                        style={{
                          top: `${timeToPercent(b.start_time)}%`,
                          height: `${durationToPercent(b.start_time, b.end_time)}%`,
                          background: statusColor[b.status],
                        }}
                        onClick={() => {
                          setEditingBooking(b)
                          setFormModalOpen(true)
                        }}
                      >
                        <span className={styles.blockCustomer}>
                          {b.customer_name}
                        </span>
                        <span className={styles.blockService}>
                          {b.service_name}
                        </span>
                        <span className={styles.blockTime}>
                          {b.start_time}~{b.end_time}
                        </span>
                      </div>
                    ))}
                  </div>
                )
              })}
              {isNowVisible && selectedDate === today && (
                <div
                  className={styles.nowIndicator}
                  style={{ top: `${nowPercent}%` }}
                >
                  <div className={styles.nowDot} />
                  <div className={styles.nowLine} />
                </div>
              )}
            </div>
          </div>
        )}

        {/* 주간 뷰 */}
        {pcView === 'week' && (
          <div className={styles.scheduleWrap}>
            <div className={styles.staffHeader}>
              <div className={styles.timeLabelSpacer} />
              {weekDates.map((date) => {
                const d = new Date(date)
                const isToday = date === today
                return (
                  <div
                    key={date}
                    className={`${styles.staffHeaderCell} ${isToday ? styles.staffHeaderCellToday : ''}`}
                  >
                    <span>
                      {d.toLocaleDateString('ko-KR', { weekday: 'short' })}
                    </span>
                    <span
                      className={`${styles.dateNum} ${isToday ? styles.dateNumToday : ''}`}
                    >
                      {d.getDate()}
                    </span>
                  </div>
                )
              })}
            </div>
            <div className={styles.dayGridWrap}>
              <div className={styles.timeLabels}>
                {HOUR_LABELS.map((label, i) => (
                  <div
                    key={i}
                    className={styles.timeLabel}
                    style={{ top: `${(i / (END_HOUR - START_HOUR)) * 100}%` }}
                  >
                    {label}
                  </div>
                ))}
              </div>
              {weekDates.map((date) => {
                const staffFilter =
                  selectedStaff === '전체' ? undefined : selectedStaff
                const dayBookings = applyFilter(
                  bookings.filter(
                    (b) =>
                      b.date === date &&
                      (!staffFilter || b.staff_name === staffFilter)
                  )
                )
                const isToday = date === today
                return (
                  <div
                    key={date}
                    className={`${styles.staffColumn} ${isToday ? styles.staffColumnToday : ''}`}
                  >
                    {HOUR_LABELS.map((_, i) => (
                      <div
                        key={i}
                        className={styles.gridLine}
                        style={{
                          top: `${(i / (END_HOUR - START_HOUR)) * 100}%`,
                        }}
                      />
                    ))}
                    {dayBookings.map((b) => (
                      <div
                        key={b.booking_id}
                        className={styles.bookingBlock}
                        style={{
                          top: `${timeToPercent(b.start_time)}%`,
                          height: `${durationToPercent(b.start_time, b.end_time)}%`,
                          background: statusColor[b.status],
                        }}
                        onClick={() => {
                          setEditingBooking(b)
                          setFormModalOpen(true)
                        }}
                      >
                        <span className={styles.blockCustomer}>
                          {b.customer_name}
                        </span>
                        <span className={styles.blockService}>
                          {b.service_name}
                        </span>
                      </div>
                    ))}
                  </div>
                )
              })}
              {isNowVisible && weekDates.includes(today) && (
                <div
                  className={styles.nowIndicator}
                  style={{ top: `${nowPercent}%` }}
                >
                  <div className={styles.nowDot} />
                  <div className={styles.nowLine} />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ─── 모바일 ──────────────────────────────── */}
      <div className={styles.mobileOnly}>
        <div className={styles.mobileTabs}>
          {(['today', 'upcoming', 'all'] as MobileTab[]).map((tab) => (
            <button
              key={tab}
              className={`${styles.mobileTab} ${!mobileSelectedDate && mobileTab === tab ? styles.mobileTabActive : ''}`}
              onClick={() => {
                setMobileTab(tab)
                setMobileSelectedDate(null)
              }}
            >
              {tab === 'today' ? '오늘' : tab === 'upcoming' ? '예정' : '전체'}
            </button>
          ))}
        </div>

        {/* 모바일 오늘 탭 통계 */}
        {!mobileSelectedDate && mobileTab === 'today' && (
          <>
            <div className={styles.progressWrap}>
              <div className={styles.progressHeader}>
                <span className={styles.progressLabel}>오늘 업무 진행률</span>
                <span className={styles.progressPercent}>
                  {dayBookingsAll.length === 0
                    ? 0
                    : Math.round(
                        (dayBookingsAll.filter((b) => b.status !== 'confirmed')
                          .length /
                          dayBookingsAll.length) *
                          100
                      )}
                  %
                </span>
              </div>
              <div className={styles.progressBar}>
                <div
                  className={styles.progressFill}
                  style={{
                    width:
                      dayBookingsAll.length === 0
                        ? '0%'
                        : `${(dayBookingsAll.filter((b) => b.status !== 'confirmed').length / dayBookingsAll.length) * 100}%`,
                  }}
                />
              </div>
              <div className={styles.progressDetail}>
                <span>전체 {dayBookingsAll.length}건</span>
                <span>남은 예약 {stats.confirmed}건</span>
              </div>
            </div>

            <div className={styles.statsGrid}>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>예약</span>
                <span className={styles.statValue}>{stats.confirmed}건</span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>결제</span>
                <span className={`${styles.statValue} ${styles.statPaid}`}>
                  {stats.paid}건
                </span>
                <span className={styles.statSub}>
                  {formatPrice(stats.paidAmount)}
                </span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>미수금</span>
                <span className={`${styles.statValue} ${styles.statUnpaidVal}`}>
                  {dayBookingsAll.filter((b) => b.status === 'unpaid').length}건
                </span>
                <span className={styles.statSub}>
                  {formatPrice(stats.unpaidAmount)}
                </span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>취소</span>
                <span className={`${styles.statValue} ${styles.statCancelled}`}>
                  {stats.cancelled}건
                </span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>노쇼</span>
                <span className={`${styles.statValue} ${styles.statNoshow}`}>
                  {stats.noshow}건
                </span>
              </div>
            </div>
          </>
        )}

        <button
          className={styles.mobileSectionTitle}
          onClick={() => setCalModalOpen(true)}
        >
          <span className={styles.mobileSectionLabel}>
            {mobileSelectedDate
              ? formatDateFull(mobileSelectedDate)
              : mobileTab === 'today'
                ? '오늘'
                : mobileTab === 'upcoming'
                  ? '예정'
                  : '전체'}
          </span>
          {!mobileSelectedDate && mobileTab === 'today' && (
            <span className={styles.mobileSectionDate}>
              {formatDateShort(today)}
            </span>
          )}
        </button>

        {mobileFiltered.length === 0 ? (
          <p className={styles.empty}>예약이 없습니다</p>
        ) : mobileTab === 'all' && !mobileSelectedDate ? (
          Object.entries(groupedByDate)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([date, items]) => (
              <div key={date} className={styles.dateGroup}>
                <div className={styles.dateGroupHeader}>
                  {formatDateFull(date)}
                </div>
                {items.map((b) => (
                  <BookingCard
                    key={b.booking_id}
                    booking={b}
                    onEdit={() => {
                      setEditingBooking(b)
                      setFormModalOpen(true)
                    }}
                    onStatusChange={handleStatusChange}
                  />
                ))}
              </div>
            ))
        ) : (
          mobileFiltered.map((b) => (
            <BookingCard
              key={b.booking_id}
              booking={b}
              onEdit={() => {
                setEditingBooking(b)
                setFormModalOpen(true)
              }}
              onStatusChange={handleStatusChange}
            />
          ))
        )}

        <button
          className={styles.fab}
          onClick={() => {
            setEditingBooking(null)
            setFormModalOpen(true)
          }}
        >
          <MdAdd size={24} />
        </button>
      </div>

      <CalendarModal
        isOpen={calModalOpen}
        onClose={() => setCalModalOpen(false)}
        events={calendarEvents}
        onDateSelect={handleDateSelect}
      />

      <BookingFormModal
        isOpen={formModalOpen && !paymentModalOpen}
        onClose={() => {
          setFormModalOpen(false)
          setEditingBooking(null)
        }}
        booking={editingBooking}
        onSave={handleFormSave}
        onStatusChange={handleStatusChange}
        onDelete={handleDelete}
      />

      {paymentModalOpen && editingBooking && (
        <PaymentModal
          isOpen={paymentModalOpen}
          onClose={() => {
            setPaymentModalOpen(false)
          }}
          booking={editingBooking}
          onConfirm={handlePaymentConfirm}
        />
      )}
    </div>
  )
}

interface BookingCardProps {
  booking: Booking
  onEdit: () => void
  onStatusChange: (id: string, status: BookingStatus) => void
}

function BookingCard({ booking, onEdit, onStatusChange }: BookingCardProps) {
  const [showStatus, setShowStatus] = useState(false)

  return (
    <div
      className={styles.bookingCard}
      style={{ borderLeftColor: statusColor[booking.status] }}
      onClick={onEdit}
    >
      <div className={styles.cardTimeBlock}>
        <span className={styles.cardStartTime}>
          {formatTime(booking.start_time)}
        </span>
        <span className={styles.cardEndTime}>
          {formatTime(booking.end_time)}
        </span>
      </div>
      <div className={styles.cardInfo}>
        <div className={styles.cardTop}>
          <span className={styles.cardCustomer}>{booking.customer_name}</span>
          <span className={styles.cardService}>{booking.service_name}</span>
        </div>
        <div className={styles.cardBottom}>
          <span className={styles.cardStaff}>{booking.staff_name}</span>
          {booking.memo && (
            <span className={styles.cardMemo}>{booking.memo}</span>
          )}
        </div>
      </div>
      <div
        className={styles.cardStatusWrap}
        onClick={(e) => {
          e.stopPropagation()
          setShowStatus(!showStatus)
        }}
      >
        <span
          className={styles.cardStatus}
          style={{ color: statusColor[booking.status] }}
        >
          {statusLabel[booking.status]}
          <MdKeyboardArrowDown size={14} />
        </span>
        {showStatus && (
          <div className={styles.statusDropdown}>
            {(Object.keys(statusLabel) as BookingStatus[]).map((s) => (
              <button
                key={s}
                className={styles.statusOption}
                style={{ color: statusColor[s] }}
                onClick={(e) => {
                  e.stopPropagation()
                  onStatusChange(booking.booking_id, s)
                  setShowStatus(false)
                }}
              >
                {statusLabel[s]}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
