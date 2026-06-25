import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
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
import {
  useBookings,
  useCreateBooking,
  useDeleteBooking,
  useUpdateBooking,
} from '../../../features/bookings/api/useBookings.ts'
import {
  statusColor,
  statusLabel,
} from '../../../features/bookings/constants.ts'
import type {
  Booking,
  BookingFormData,
  BookingStatus,
} from '../../../features/bookings/types.ts'
import { useServices } from '../../../features/services/api/useServices.ts'
import { useStaff } from '../../../features/staff/api/useStaff.ts'
import { useSettings } from '../../../features/settings/api/useSettings.ts'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import { getPageState, savePageState } from '../../../store/pageStateStore.ts'
import BookingFormModal from './BookingFormModal.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import styles from './BookingsPage.module.css'
import PaymentModal from './PaymentModal.tsx'

type PcView = 'day' | 'week'
type MobileTab = 'today' | 'upcoming' | 'all'

const HOUR_HEIGHT = 130

function timeToTopPx(time: string, startHour: number): number {
  const [h, m] = time.split(':').map(Number)
  return ((h - startHour) * 60 + m) * (HOUR_HEIGHT / 60)
}

function durationToPx(start: string, end: string): number {
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  return ((eh - sh) * 60 + (em - sm)) * (HOUR_HEIGHT / 60)
}

function getInitial(name: string) {
  return name ? name.charAt(0).toUpperCase() : '?'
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

type BookingsPageState = { pcView: PcView; selectedDate: string; weekBase: string; filterStaff: string; filterService: string }

export default function BookingsPage() {
  const location = useLocation()
  const fromPin = (location.state as { fromPin?: boolean } | null)?.fromPin === true
  const saved = fromPin ? getPageState<BookingsPageState>(location.pathname) : undefined

  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const shopId = (user ? getActiveShop(user)?.shop_id : undefined) ?? ''

  const { data: staffList = [] } = useStaff(userId)
  const { data: serviceList = [] } = useServices(userId)

  const activeStaff = useMemo(
    () => staffList.filter((s) => s.status === 'active'),
    [staffList]
  )
  const activeStaffNames = useMemo(
    () => activeStaff.map((s) => s.user_name),
    [activeStaff]
  )
  const staffColorMap = useMemo(
    () => Object.fromEntries(activeStaff.map((s) => [s.user_name, s.color ?? '#6366f1'])),
    [activeStaff]
  )
  const activeServiceNames = useMemo(
    () => serviceList.filter((s) => s.is_active).map((s) => s.name),
    [serviceList]
  )

  const [formModalOpen, setFormModalOpen] = useState(false)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null)
  const [calModalOpen, setCalModalOpen] = useState(false)
  const [pcView, setPcView] = useState<PcView>(saved?.pcView ?? 'day')
  const [selectedDate, setSelectedDate] = useState(saved?.selectedDate ?? todayStr())
  const [weekBase, setWeekBase] = useState(saved?.weekBase ?? todayStr())
  const [selectedStaff, setSelectedStaff] = useState('')
  const [mobileTab, setMobileTab] = useState<MobileTab>('today')
  const [mobileSelectedDate, setMobileSelectedDate] = useState<string | null>(
    null
  )
  const [now, setNow] = useState(new Date())
  const [showFilter, setShowFilter] = useState(false)
  const [filterStaff, setFilterStaff] = useState(saved?.filterStaff ?? '전체')
  const [filterService, setFilterService] = useState(saved?.filterService ?? '전체')

  const today = todayStr()

  useEffect(() => {
    savePageState(location.pathname, { pcView, selectedDate, weekBase, filterStaff, filterService })
  }, [pcView, selectedDate, weekBase, filterStaff, filterService, location.pathname])

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const weekDates = getWeekDates(weekBase)
  const from = weekDates[0]
  const to = weekDates[6]
  const { data: bookings = [], isLoading } = useBookings(shopId, from, to)
  const { data: settings } = useSettings(userId)
  const createMut = useCreateBooking(shopId)
  const updateMut = useUpdateBooking(shopId)
  const deleteMut = useDeleteBooking(shopId)

  const selectedDow = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number)
    return new Date(y, m - 1, d).getDay()
  }, [selectedDate])

  const { startHour, endHour } = useMemo(() => {
    const DEFAULT = { startHour: 8, endHour: 23 }
    if (!settings?.hours?.length) return DEFAULT
    if (pcView === 'day') {
      const h = settings.hours.find((h) => h.day_of_week === selectedDow)
      if (!h || !h.is_open) return DEFAULT
      return {
        startHour: parseInt(h.open_time.split(':')[0], 10),
        endHour: parseInt(h.close_time.split(':')[0], 10),
      }
    }
    const openDays = settings.hours.filter((h) => h.is_open)
    if (!openDays.length) return DEFAULT
    const starts = openDays.map((h) => parseInt(h.open_time.split(':')[0], 10))
    const ends = openDays.map((h) => parseInt(h.close_time.split(':')[0], 10))
    return { startHour: Math.min(...starts), endHour: Math.max(...ends) }
  }, [settings, selectedDow, pcView])

  const hourLabels = useMemo(
    () =>
      Array.from({ length: endHour - startHour + 1 }, (_, i) => {
        const h = startHour + i
        return `${String(h).padStart(2, '0')}:00`
      }),
    [startHour, endHour]
  )

  const nowTopPx = timeToTopPx(
    `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    startHour
  )
  const isNowVisible = now.getHours() >= startHour && now.getHours() < endHour

  const isClosedDay = (dateStr: string): boolean => {
    if (!settings) return false
    if (settings.holidays?.some((h) => h.date === dateStr)) return true
    const [y, m, d] = dateStr.split('-').map(Number)
    const dow = new Date(y, m - 1, d).getDay()
    const entry = settings.hours?.find((h) => h.day_of_week === dow)
    return !entry?.is_open
  }

  const getClosedReason = (dateStr: string): string => {
    if (!settings) return '휴무'
    const holiday = settings.holidays?.find((h) => h.date === dateStr)
    if (holiday) return holiday.reason || '휴무'
    return '정기 휴무'
  }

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
      .reduce((s, b) => s + (b.unpaid_amount ?? 0), 0),
    cancelled: dayBookingsAll.filter((b) => b.status === 'cancelled').length,
    noshow: dayBookingsAll.filter((b) => b.status === 'noshow').length,
  }

  const handleDateSelect = (date: string) => {
    setSelectedDate(date)
    setWeekBase(date)
    setMobileSelectedDate(date)
  }

  const handleFormSave = (data: BookingFormData) => {
    if (editingBooking) {
      updateMut.mutate({
        id: editingBooking.booking_id,
        req: {
          date: data.date,
          start_time: data.start_time,
          end_time: data.end_time,
          service_name: data.service_name,
          service_id: data.service_id,
          staff_name: data.staff_name,
          staff_id: data.staff_id,
          status: data.status,
          note: data.note,
          total_amount: data.total_amount,
          paid_amount: editingBooking.paid_amount,
        },
      })
    } else {
      createMut.mutate({ ...data, shop_id: shopId })
    }
    setFormModalOpen(false)
    setEditingBooking(null)
  }

  const handleStatusChange = (bookingId: string, status: BookingStatus) => {
    const booking = bookings.find((b) => b.booking_id === bookingId)
    if (!booking) return
    if (status === 'paid' || status === 'unpaid') {
      setEditingBooking(booking)
      setPaymentModalOpen(true)
      return
    }
    updateMut.mutate({
      id: bookingId,
      req: {
        date: booking.date,
        start_time: booking.start_time,
        end_time: booking.end_time,
        service_name: booking.service_name,
        service_id: booking.service_id,
        staff_name: booking.staff_name,
        staff_id: booking.staff_id,
        status,
        note: booking.note,
        total_amount: booking.total_amount,
        paid_amount: booking.paid_amount,
      },
    })
  }

  const handlePaymentConfirm = (
    bookingId: string,
    data: {
      amount: number
      paid_amount: number
      payment_method: 'cash' | 'card' | 'transfer' | 'unpaid'
    }
  ) => {
    const booking = bookings.find((b) => b.booking_id === bookingId)
    if (!booking) return
    const status: BookingStatus =
      data.payment_method === 'unpaid' ? 'unpaid' : 'paid'
    updateMut.mutate({
      id: bookingId,
      req: {
        date: booking.date,
        start_time: booking.start_time,
        end_time: booking.end_time,
        service_name: booking.service_name,
        service_id: booking.service_id,
        staff_name: booking.staff_name,
        staff_id: booking.staff_id,
        status,
        note: booking.note,
        total_amount: data.amount,
        paid_amount: data.paid_amount,
      },
    })
    setPaymentModalOpen(false)
    setEditingBooking(null)
  }

  const handleDelete = (bookingId: string) => {
    deleteMut.mutate(bookingId)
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

  const staffColumnsFiltered = activeStaffNames.filter(
    (s) => filterStaff === '전체' || s === filterStaff
  )

  if (isLoading) {
    return <div className={styles.pageLoader}>
      <Spinner />
    </div>
  }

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
                {['전체', ...activeStaffNames].map((s) => (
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
                {['전체', ...activeServiceNames].map((s) => (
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
                <option value="">전체</option>
              {activeStaffNames.map((s) => (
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
          <>
          <div className={styles.daySchedule}>
            {/* 헤더 행 */}
            <div className={styles.dayHead}>
              <div className={styles.dayTimeHead} />
              {staffColumnsFiltered.map((staff) => (
                <div key={staff} className={styles.dayStaffHead}>
                  <div className={styles.staffAvatar} style={{ background: staffColorMap[staff] ?? '#6366f1' }}>
                    {getInitial(staff)}
                  </div>
                  <span className={styles.staffAvatarName}>{staff}</span>
                </div>
              ))}
            </div>
            {/* 바디 행 */}
            <div className={styles.dayBody}>
              <div
                className={styles.dayTimeBody}
                style={{ height: `${(endHour - startHour) * HOUR_HEIGHT + 48}px` }}
              >
                {hourLabels.map((_, i) => {
                  const h = startHour + i
                  const period = h < 12 ? '오전' : '오후'
                  const display = `${h % 12 || 12}:00`
                  return (
                    <div key={i} className={styles.timeLabel} style={{ top: `${i * HOUR_HEIGHT}px` }}>
                      <span className={styles.timePeriod}>{period}</span>
                      <span className={styles.timeHour}>{display}</span>
                    </div>
                  )
                })}
                {isNowVisible && selectedDate === today && (
                  <div className={styles.nowDotOnly} style={{ top: `${nowTopPx}px` }} />
                )}
              </div>
              {isClosedDay(selectedDate) ? (
                <div className={styles.closedDayPanel} style={{ height: `${(endHour - startHour) * HOUR_HEIGHT + 48}px` }}>
                  <span className={styles.closedDayLabel}>휴무</span>
                  <span className={styles.closedDayReason}>{getClosedReason(selectedDate)}</span>
                </div>
              ) : (
                staffColumnsFiltered.map((staff) => {
                  const staffBookings = applyFilter(
                    bookings.filter((b) => b.date === selectedDate && b.staff_name === staff)
                  )
                  const staffColor = staffColorMap[staff] ?? '#6366f1'
                  return (
                    <div
                      key={staff}
                      className={styles.dayStaffBody}
                      style={{ height: `${(endHour - startHour) * HOUR_HEIGHT + 48}px` }}
                    >
                      {hourLabels.map((_, i) => (
                        <div key={i} className={styles.gridLine} style={{ top: `${i * HOUR_HEIGHT}px` }} />
                      ))}
                      {isNowVisible && selectedDate === today && (
                        <div className={styles.nowLineOnly} style={{ top: `${nowTopPx}px` }} />
                      )}
                      {staffBookings.map((b) => (
                        <div
                          key={b.booking_id}
                          className={styles.bookingBlock}
                          style={{
                            top: `${timeToTopPx(b.start_time, startHour)}px`,
                            height: `${Math.max(durationToPx(b.start_time, b.end_time), 24)}px`,
                            background: staffColor,
                          }}
                          onClick={() => { setEditingBooking(b); setFormModalOpen(true) }}
                        >
                          <div className={styles.blockStatusDot} style={{ background: statusColor[b.status] }} />
                          <span className={styles.blockCustomer}>{b.customer_name}</span>
                          <span className={styles.blockService}>{b.service_name}</span>
                          <span className={styles.blockTime}>{b.start_time} ~ {b.end_time}</span>
                        </div>
                      ))}
                    </div>
                  )
                })
              )}
            </div>
          </div>
          </>
        )}

        {/* 주간 뷰 */}
        {pcView === 'week' && (
          <div className={styles.scheduleWrap}>
            <div className={styles.staffHeader}>
              <div className={styles.timeLabelSpacer} />
              {weekDates.map((date) => {
                const d = new Date(date)
                const isToday = date === today
                const isClosed = isClosedDay(date)
                return (
                  <div
                    key={date}
                    className={`${styles.staffHeaderCell} ${isToday ? styles.staffHeaderCellToday : ''} ${isClosed ? styles.staffHeaderCellClosed : ''}`}
                  >
                    <span>
                      {d.toLocaleDateString('ko-KR', { weekday: 'short' })}
                    </span>
                    <span
                      className={`${styles.dateNum} ${isToday ? styles.dateNumToday : ''}`}
                    >
                      {d.getDate()}
                    </span>
                    {isClosed && <span className={styles.closedBadge}>휴무</span>}
                  </div>
                )
              })}
            </div>
            <div
              className={styles.dayGridWrap}
              style={{ height: `${(endHour - startHour) * HOUR_HEIGHT + 48}px` }}
            >
              <div className={styles.timeLabels}>
                {hourLabels.map((_, i) => {
                  const h = startHour + i
                  const period = h < 12 ? '오전' : '오후'
                  const display = `${h % 12 || 12}:00`
                  return (
                    <div
                      key={i}
                      className={styles.timeLabel}
                      style={{ top: `${i * HOUR_HEIGHT}px` }}
                    >
                      <span className={styles.timePeriod}>{period}</span>
                      <span className={styles.timeHour}>{display}</span>
                    </div>
                  )
                })}
              </div>
              {weekDates.map((date) => {
                const staffFilter =
                  selectedStaff === '' ? undefined : selectedStaff
                const dayBookings = applyFilter(
                  bookings.filter(
                    (b) =>
                      b.date === date &&
                      (!staffFilter || b.staff_name === staffFilter)
                  )
                )
                const isToday = date === today
                const isClosed = isClosedDay(date)
                return (
                  <div
                    key={date}
                    className={`${styles.staffColumn} ${isToday ? styles.staffColumnToday : ''} ${isClosed ? styles.staffColumnClosed : ''}`}
                  >
                    {hourLabels.map((_, i) => (
                      <div
                        key={i}
                        className={styles.gridLine}
                        style={{ top: `${i * HOUR_HEIGHT}px` }}
                      />
                    ))}
                    {isClosed && (
                      <div className={styles.weekClosedPanel}>
                        <span className={styles.closedDayLabel}>휴무</span>
                        <span className={styles.closedDayReason}>{getClosedReason(date)}</span>
                      </div>
                    )}
                    {dayBookings.map((b) => (
                      <div
                        key={b.booking_id}
                        className={styles.bookingBlock}
                        style={{
                          top: `${timeToTopPx(b.start_time, startHour)}px`,
                          height: `${Math.max(durationToPx(b.start_time, b.end_time), 24)}px`,
                          background: staffColorMap[b.staff_name] ?? statusColor[b.status],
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
                  style={{ top: `${nowTopPx}px` }}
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
          {booking.note && (
            <span className={styles.cardMemo}>{booking.note}</span>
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
