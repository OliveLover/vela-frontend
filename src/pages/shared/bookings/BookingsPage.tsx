import interactionPlugin from '@fullcalendar/interaction'
import FullCalendar from '@fullcalendar/react'
import timeGridPlugin from '@fullcalendar/timegrid'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  MdAdd,
  MdChevronLeft,
  MdChevronRight,
  MdClose,
  MdKeyboardArrowDown,
} from 'react-icons/md'
import Calendar from '../../../components/ui/calendar/Calendar.tsx'
import BookingFormModal from './BookingFormModal.tsx'
import styles from './BookingsPage.module.css'

export type BookingStatus = 'confirmed' | 'completed' | 'cancelled' | 'noshow'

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
}

const statusLabel: Record<BookingStatus, string> = {
  confirmed: '예약',
  completed: '완료',
  cancelled: '취소',
  noshow: '노쇼',
}

const statusColor: Record<BookingStatus, string> = {
  confirmed: '#6366f1',
  completed: '#22c55e',
  cancelled: '#9ca3af',
  noshow: '#ef4444',
}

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
    start_time: '11:00',
    end_time: '13:00',
    customer_name: '이수진',
    service_name: '염색',
    staff_name: '이스태프',
    status: 'confirmed',
    memo: '애쉬 브라운',
  },
  {
    booking_id: '3',
    date: '2026-05-27',
    start_time: '14:00',
    end_time: '16:30',
    customer_name: '박지현',
    service_name: '파마',
    staff_name: '김매니저',
    status: 'completed',
  },
  {
    booking_id: '4',
    date: '2026-05-28',
    start_time: '10:00',
    end_time: '11:00',
    customer_name: '홍길동',
    service_name: '커트',
    staff_name: '이스태프',
    status: 'confirmed',
  },
  {
    booking_id: '5',
    date: '2026-05-28',
    start_time: '13:00',
    end_time: '14:00',
    customer_name: '최지원',
    service_name: '커트',
    staff_name: '김매니저',
    status: 'noshow',
  },
  {
    booking_id: '6',
    date: '2026-05-29',
    start_time: '11:00',
    end_time: '12:00',
    customer_name: '정민수',
    service_name: '커트',
    staff_name: '이스태프',
    status: 'cancelled',
  },
  {
    booking_id: '7',
    date: '2026-05-26',
    start_time: '09:00',
    end_time: '10:00',
    customer_name: '강지수',
    service_name: '커트',
    staff_name: '김매니저',
    status: 'completed',
  },
  {
    booking_id: '8',
    date: '2026-05-20',
    start_time: '10:00',
    end_time: '11:00',
    customer_name: '윤지수',
    service_name: '커트',
    staff_name: '김매니저',
    status: 'completed',
  },
]

type MobileTab = 'today' | 'upcoming' | 'all'

function toDatetimeStr(date: string, time: string) {
  return `${date}T${time}:00`
}

function formatTime(time: string) {
  const [h, m] = time.split(':')
  const hour = Number(h)
  const ampm = hour < 12 ? '오전' : '오후'
  const displayHour = hour % 12 || 12
  return `${ampm} ${displayHour}:${m}`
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

// 달력 모달
interface CalendarModalProps {
  isOpen: boolean
  onClose: () => void
  onDateSelect: (date: string) => void
  events: { date: string; count: number }[]
}

function CalendarModal({
  isOpen,
  onClose,
  onDateSelect,
  events,
}: CalendarModalProps) {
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
  const calendarRef = useRef<FullCalendar>(null)
  const [bookings, setBookings] = useState<Booking[]>(dummyBookings)
  const [formModalOpen, setFormModalOpen] = useState(false)
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null)
  const [calModalOpen, setCalModalOpen] = useState(false)
  const [mobileTab, setMobileTab] = useState<MobileTab>('today')
  const [mobileSelectedDate, setMobileSelectedDate] = useState<string | null>(
    null
  )
  const [calendarTitle, setCalendarTitle] = useState('')

  const today = todayStr()

  const calendarEvents = Object.entries(
    bookings.reduce<Record<string, number>>((acc, b) => {
      acc[b.date] = (acc[b.date] ?? 0) + 1
      return acc
    }, {})
  ).map(([date, count]) => ({ date, count }))

  const fcEvents = bookings.map((b) => ({
    id: b.booking_id,
    title: `${b.customer_name} · ${b.service_name}`,
    start: toDatetimeStr(b.date, b.start_time),
    end: toDatetimeStr(b.date, b.end_time),
    backgroundColor: statusColor[b.status],
    borderColor: statusColor[b.status],
    extendedProps: { booking: b },
  }))

  const handleDateSelect = (date: string) => {
    // PC: 해당 주로 이동
    calendarRef.current?.getApi().gotoDate(date)
    // 모바일: 해당 날짜 선택
    setMobileSelectedDate(date)
  }

  const handlePrev = () => calendarRef.current?.getApi().prev()
  const handleNext = () => calendarRef.current?.getApi().next()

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
    setBookings((prev) =>
      prev.map((b) => (b.booking_id === bookingId ? { ...b, status } : b))
    )
  }

  const handleDelete = (bookingId: string) => {
    setBookings((prev) => prev.filter((b) => b.booking_id !== bookingId))
  }

  // 모바일 필터
  const mobileFiltered = (() => {
    if (mobileSelectedDate) {
      return bookings
        .filter((b) => b.date === mobileSelectedDate)
        .sort((a, b) => a.start_time.localeCompare(b.start_time))
    }
    if (mobileTab === 'today')
      return bookings
        .filter((b) => b.date === today)
        .sort((a, b) => a.start_time.localeCompare(b.start_time))
    if (mobileTab === 'upcoming')
      return bookings
        .filter((b) => b.date >= today && b.status === 'confirmed')
        .sort(
          (a, b) =>
            a.date.localeCompare(b.date) ||
            a.start_time.localeCompare(b.start_time)
        )
    return bookings.sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.start_time.localeCompare(b.start_time)
    )
  })()

  const groupedByDate = mobileFiltered.reduce<Record<string, Booking[]>>(
    (acc, b) => {
      if (!acc[b.date]) acc[b.date] = []
      acc[b.date].push(b)
      return acc
    },
    {}
  )

  // 모바일 섹션 타이틀
  const mobileSectionTitle = mobileSelectedDate
    ? formatDateFull(mobileSelectedDate)
    : mobileTab === 'today'
      ? '오늘'
      : mobileTab === 'upcoming'
        ? '예정'
        : '전체'

  const mobileSectionDate = mobileSelectedDate
    ? null
    : mobileTab === 'today'
      ? formatDateShort(today)
      : null

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>예약 관리</h1>
          <p className={styles.subtitle}>매장 예약을 관리합니다</p>
        </div>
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

      {/* ─── PC ─────────────────────────────────── */}
      <div className={styles.pcOnly}>
        <div className={styles.calendarNav}>
          <button className={styles.navBtn} onClick={handlePrev}>
            <MdChevronLeft size={20} />
          </button>
          <button
            className={styles.calendarTitle}
            onClick={() => setCalModalOpen(true)}
          >
            {calendarTitle}
          </button>
          <button className={styles.navBtn} onClick={handleNext}>
            <MdChevronRight size={20} />
          </button>
          <button
            className={styles.todayBtn}
            onClick={() => calendarRef.current?.getApi().today()}
          >
            오늘
          </button>
        </div>

        <div className={styles.calendarWrap}>
          <FullCalendar
            ref={calendarRef}
            plugins={[timeGridPlugin, interactionPlugin]}
            initialView="timeGridWeek"
            locale="ko"
            headerToolbar={false}
            events={fcEvents}
            height="auto"
            slotMinTime="09:00:00"
            slotMaxTime="21:00:00"
            slotDuration="00:30:00"
            allDaySlot={false}
            nowIndicator
            datesSet={(info) => setCalendarTitle(info.view.title)}
            dateClick={() => {
              setEditingBooking(null)
              setFormModalOpen(true)
            }}
            eventClick={(info) => {
              const booking = info.event.extendedProps.booking as Booking
              setEditingBooking(booking)
              setFormModalOpen(true)
            }}
            eventContent={(arg) => {
              const booking = arg.event.extendedProps.booking as Booking
              return (
                <div className={styles.eventContent}>
                  <span className={styles.eventTime}>{booking.start_time}</span>
                  <span className={styles.eventTitle}>
                    {booking.customer_name}
                  </span>
                  <span className={styles.eventService}>
                    {booking.service_name}
                  </span>
                </div>
              )
            }}
          />
        </div>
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

        {/* 클릭하면 달력 모달 */}
        <button
          className={styles.mobileSectionTitle}
          onClick={() => setCalModalOpen(true)}
        >
          <span className={styles.mobileSectionLabel}>
            {mobileSectionTitle}
          </span>
          {mobileSectionDate && (
            <span className={styles.mobileSectionDate}>
              {mobileSectionDate}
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
        isOpen={formModalOpen}
        onClose={() => {
          setFormModalOpen(false)
          setEditingBooking(null)
        }}
        booking={editingBooking}
        onSave={handleFormSave}
        onStatusChange={handleStatusChange}
        onDelete={handleDelete}
      />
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
