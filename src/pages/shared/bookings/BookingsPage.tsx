import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { createPortal } from 'react-dom'
import {
  MdAdd,
  MdChevronLeft,
  MdChevronRight,
  MdClose,
  MdKeyboardArrowDown,
} from 'react-icons/md'
import Calendar from '../../../components/ui/calendar/Calendar.tsx'
import SearchSelectField from '../../../components/ui/searchSelect/SearchSelectField.tsx'
import {
  useBookings,
  useCreateBooking,
  useDeleteBooking,
  useProcessPayment,
  useUpdateBooking,
} from '../../../features/bookings/api/useBookings.ts'
import { useCreateBookingGroup } from '../../../features/bookings/api/useBookingGroups.ts'
import { useBookableStaff } from '../../../features/staff/api/useStaff.ts'
import {
  OPERATING_END_HOUR,
  OPERATING_START_HOUR,
  statusChipOrder,
  statusColor,
  statusLabel,
} from '../../../features/bookings/constants.ts'
import type {
  Booking,
  BookingFormData,
  BookingStatus,
  CreateBookingGroupInput,
  ProcessPaymentInput,
} from '../../../features/bookings/types.ts'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import { getPageState, savePageState } from '../../../store/pageStateStore.ts'
import BookingActionModal from './BookingActionModal.tsx'
import BookingFormModal from './BookingFormModal.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import styles from './BookingsPage.module.css'
import PaymentModal from './PaymentModal.tsx'
import { useBookingSocket } from '../../../features/bookings/useBookingSocket.ts'

type MobileTab = 'today' | 'upcoming' | 'all'

import { parseTimeMinutes } from '../../../features/bookings/timeUtils.ts'

const HOUR_HEIGHT = 42
const MIN_LANE_WIDTH = 64
const MAX_LANE_WIDTH = 380
const LANE_GAP = 4

function timeToTopPx(time: string, startHour: number): number {
  const totalMin = parseTimeMinutes(time)
  return (totalMin - startHour * 60) * (HOUR_HEIGHT / 60)
}

function durationToPx(start: string, end: string): number {
  return (parseTimeMinutes(end) - parseTimeMinutes(start)) * (HOUR_HEIGHT / 60)
}

function formatTime(time: string) {
  if (time.startsWith('오전') || time.startsWith('오후')) return time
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

function getMonthRange(dateStr: string): [string, string] {
  const d = new Date(dateStr)
  const first = new Date(d.getFullYear(), d.getMonth(), 1)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0)
  return [first.toISOString().split('T')[0], last.toISOString().split('T')[0]]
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

type BookingsPageState = { selectedDate: string }

export default function BookingsPage() {
  const location = useLocation()
  const fromPin = (location.state as { fromPin?: boolean } | null)?.fromPin === true
  const saved = fromPin ? getPageState<BookingsPageState>(location.pathname) : undefined

  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const shopId = (user ? getActiveShop(user)?.shop_id : undefined) ?? ''
  useBookingSocket(shopId || undefined)

  const { data: staffList = [] } = useBookableStaff(userId)
  const activeStaff = useMemo(() => staffList.filter((s) => s.is_active), [staffList])
  // 'all' | 'unassigned' | shop_user_id
  const [staffFilter, setStaffFilter] = useState('all')

  const [actionModalOpen, setActionModalOpen] = useState(false)
  const [formModalOpen, setFormModalOpen] = useState(false)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [editingBookingId, setEditingBookingId] = useState<string | null>(null)
  const [calModalOpen, setCalModalOpen] = useState(false)
  const [selectedDate, setSelectedDate] = useState(saved?.selectedDate ?? todayStr())
  const [mobileTab, setMobileTab] = useState<MobileTab>('today')
  const [mobileSelectedDate, setMobileSelectedDate] = useState<string | null>(
    null
  )
  const [now, setNow] = useState(new Date())

  const today = todayStr()

  useEffect(() => {
    savePageState(location.pathname, { selectedDate })
  }, [selectedDate, location.pathname])

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const [monthFrom, monthTo] = getMonthRange(selectedDate)
  const { data: bookings = [], isLoading } = useBookings(shopId, monthFrom, monthTo)
  // 스냅샷으로 들고 있으면 모달이 열려있는 동안 상태가 바뀌어도 갱신이 안 되니, id만 들고 목록에서 매번 최신값을 찾음
  // (필터링과 무관하게 항상 전체 목록에서 찾아야 필터를 바꿔도 열려있던 모달이 안 깨짐)
  const editingBooking = bookings.find((b) => b.booking_id === editingBookingId) ?? null
  // 통합 수납 모달에 넘길 묶음 — 그룹에 속한 예약이면 같은 달에 로드된 bookings에서 group_id가
  // 같은 예약들을 그대로 모으고(별도 조회 없이 캘린더가 이미 들고 있는 데이터로 충분), 단건이면
  // 그 예약 하나만 담긴 배열(=묶음 크기 1)로 — PaymentModal 입장에선 둘이 완전히 같은 모양
  const editingBookings = !editingBooking
    ? []
    : editingBooking.booking_group_id
      ? bookings.filter((b) => b.booking_group_id === editingBooking.booking_group_id)
      : [editingBooking]
  // 예약 상세(BookingFormModal)의 "같은 방문 서비스" 목록용 — editingBooking 자신은 제외
  const editingGroupSiblings = editingBooking?.booking_group_id
    ? bookings.filter((b) => b.booking_group_id === editingBooking.booking_group_id && b.booking_id !== editingBooking.booking_id)
    : []

  const filteredBookings = useMemo(() => {
    if (staffFilter === 'all') return bookings
    if (staffFilter === 'unassigned') return bookings.filter((b) => !b.staff_id)
    return bookings.filter((b) => b.staff_id === staffFilter)
  }, [bookings, staffFilter])

  const createMut = useCreateBooking(shopId)
  const createGroupMut = useCreateBookingGroup(shopId)
  const updateMut = useUpdateBooking(shopId)
  const deleteMut = useDeleteBooking(shopId)
  const paymentMut = useProcessPayment(shopId)

  const startHour = OPERATING_START_HOUR
  const endHour = OPERATING_END_HOUR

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

  const calendarEvents = Object.entries(
    filteredBookings.reduce<Record<string, number>>((acc, b) => {
      acc[b.date] = (acc[b.date] ?? 0) + 1
      return acc
    }, {})
  ).map(([date, count]) => ({ date, count }))

  // 겹치는 예약 블록의 폭 계산을 위해 실제 트랙 픽셀 폭을 측정
  // (isLoading일 땐 이 엘리먼트가 아직 마운트 전이라, 콜백 ref로 실제 붙는 시점을 잡아야 함)
  const [trackEl, setTrackEl] = useState<HTMLDivElement | null>(null)
  const [trackWidth, setTrackWidth] = useState(0)

  useEffect(() => {
    if (!trackEl) return
    const update = () => setTrackWidth(trackEl.clientWidth)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(trackEl)
    return () => ro.disconnect()
  }, [trackEl])

  // 통계 (선택 날짜 기준)
  const dayBookingsAll = filteredBookings.filter((b) => b.date === selectedDate)

  // 하루 타임라인에서 겹치는 예약은 옆으로 나란히 배치 (직원 구분 없이 시간대만 기준)
  const laidOutBookings = useMemo(() => {
    type Placed = { booking: Booking; lane: number; startMin: number; endMin: number }
    // booking_id를 최종 타이브레이커로 둬서, 시작/종료 시간이 완전히 같은 예약끼리도 매 렌더마다
    // 같은 순서로 정렬됨 — 안 그러면 서버가 준 배열 순서가 흔들릴 때 레인이 바뀌면서 블록이
    // 화면에서 위치를 바꿔가며 깜빡이는 것처럼 보임
    const sorted = [...dayBookingsAll].sort(
      (a, b) =>
        parseTimeMinutes(a.start_time) - parseTimeMinutes(b.start_time) ||
        parseTimeMinutes(a.end_time) - parseTimeMinutes(b.end_time) ||
        a.booking_id.localeCompare(b.booking_id)
    )

    const clusters: Placed[][] = []
    let currentCluster: Placed[] = []
    let clusterEnd = -Infinity

    for (const booking of sorted) {
      const startMin = parseTimeMinutes(booking.start_time)
      const endMin = parseTimeMinutes(booking.end_time)
      if (startMin >= clusterEnd && currentCluster.length > 0) {
        clusters.push(currentCluster)
        currentCluster = []
        clusterEnd = -Infinity
      }
      const laneEnds: number[] = []
      for (const p of currentCluster) {
        laneEnds[p.lane] = Math.max(laneEnds[p.lane] ?? -Infinity, p.endMin)
      }
      let lane = laneEnds.findIndex((end) => end <= startMin)
      if (lane === -1) lane = laneEnds.length
      currentCluster.push({ booking, lane, startMin, endMin })
      clusterEnd = Math.max(clusterEnd, endMin)
    }
    if (currentCluster.length > 0) clusters.push(currentCluster)

    return clusters.flatMap((cluster) => {
      const laneCount = Math.max(...cluster.map((p) => p.lane)) + 1
      return cluster.map((p) => ({ booking: p.booking, lane: p.lane, laneCount }))
    })
  }, [dayBookingsAll])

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
    setMobileSelectedDate(date)
  }

  // 생성 모드 전용 — BookingFormModal이 서비스 1개일 때만 호출(2개 이상이면 handleGroupSave)
  const handleFormSave = (data: BookingFormData) => {
    createMut.mutate({ ...data, shop_id: shopId })
    setFormModalOpen(false)
    setEditingBookingId(null)
  }

  // 수정 모드 — 같은 방문의 여러 서비스를 전환해 가며 고친 뒤 '저장'을 누르면 바뀐 예약마다
  // 호출됨(한 번 호출일 수도, 여러 번일 수도 있음) — bookingId를 명시적으로 받아서 어느 걸
  // 고치는지 editingBooking 같은 외부 상태에 기대지 않음
  const handleUpdateBooking = (bookingId: string, data: BookingFormData) => {
    const target = bookings.find((b) => b.booking_id === bookingId)
    if (!target) return
    // 담당자가 없던 예약에 담당자를 새로 지정해서 저장하면 시술이 시작된 걸로 보고 자동으로 시술중 전환
    const autoInProgress = !target.staff_id && !!data.staff_id && target.status === 'confirmed'
    updateMut.mutate({
      id: bookingId,
      req: {
        date: data.date,
        start_time: data.start_time,
        end_time: data.end_time,
        service_name: data.service_name,
        service_id: data.service_id,
        staff_name: data.staff_name,
        staff_id: data.staff_id,
        status: autoInProgress ? 'in_progress' : data.status,
        note: data.note,
        total_amount: data.total_amount,
        paid_amount: target.paid_amount,
      },
    })
  }

  const handleUpdateDone = () => {
    setFormModalOpen(false)
    setEditingBookingId(null)
  }

  // 서비스를 2개 이상 묶어서 저장할 때만 호출됨(1개면 handleFormSave가 기존 단건 경로로 처리)
  const handleGroupSave = (data: CreateBookingGroupInput) => {
    createGroupMut.mutate(data)
    setFormModalOpen(false)
    setEditingBookingId(null)
  }

  const handleStatusChange = (bookingId: string, status: BookingStatus) => {
    const booking = bookings.find((b) => b.booking_id === bookingId)
    if (!booking) return
    if (status === 'paid' || status === 'unpaid') {
      setEditingBookingId(booking.booking_id)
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
    data: ProcessPaymentInput
  ) => {
    paymentMut.mutate({
      id: bookingId,
      req: data,
    })
    setPaymentModalOpen(false)
    setFormModalOpen(false)
    setEditingBookingId(null)
  }

  // 수납 정보 모달에서 메모만 저장 — 결제줄/회원권/크레딧 로직을 건드리는 /payments가 아니라
  // 일반 예약 수정(/bookings/{id})으로 보내서 다른 값은 그대로 두고 메모만 바뀌게 함
  const handleSaveMemo = (bookingId: string, note: string) => {
    const booking = bookings.find((b) => b.booking_id === bookingId)
    if (!booking) return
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
        status: booking.status,
        note,
        total_amount: booking.total_amount,
        paid_amount: booking.paid_amount,
      },
    })
  }

  const handleDelete = (bookingId: string) => {
    deleteMut.mutate(bookingId)
    // 삭제 후엔 첫 모달(예약 액션)로 돌아가지 않고 완전히 닫음
    setFormModalOpen(false)
    setActionModalOpen(false)
    setEditingBookingId(null)
  }

  // 그룹 전체 삭제 — 새 벌크 API 없이 기존 단건 삭제를 예약 id마다 순차 호출
  const handleDeleteGroup = (bookingIds: string[]) => {
    for (const id of bookingIds) deleteMut.mutate(id)
    setFormModalOpen(false)
    setActionModalOpen(false)
    setEditingBookingId(null)
  }

  const mobileFiltered = (() => {
    const base = mobileSelectedDate
      ? filteredBookings.filter((b) => b.date === mobileSelectedDate)
      : mobileTab === 'today'
        ? filteredBookings.filter((b) => b.date === today)
        : mobileTab === 'upcoming'
          ? filteredBookings.filter(
              (b) => b.date >= today && b.status === 'confirmed'
            )
          : filteredBookings
    return base.sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.start_time.localeCompare(b.start_time)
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
      </div>

      {/* ─── PC ─────────────────────────────────── */}
      <div className={styles.pcOnly}>
        <div className={styles.bookingLayout}>
          <aside className={styles.sidebar}>
            <Calendar
              events={calendarEvents}
              selectedDate={selectedDate}
              onDateClick={(date) => setSelectedDate(date)}
            />

            <SearchSelectField
              label="담당자"
              value={staffFilter}
              searchable={false}
              options={[
                { id: 'all', name: '전체' },
                { id: 'unassigned', name: '미배정' },
                ...activeStaff.map((s) => ({ id: s.shop_user_id, name: s.name })),
              ]}
              onSelect={setStaffFilter}
            />

            <div className={styles.sidebarStats}>
              <div className={styles.sidebarStatRow}>
                <span className={styles.sidebarStatLabel}>오늘 예약 수</span>
                <span className={styles.sidebarStatValue}>
                  {filteredBookings.filter((b) => b.date === today).length}명
                </span>
              </div>
              <div className={styles.sidebarStatRow}>
                <span className={styles.sidebarStatLabel}>
                  {new Date(selectedDate).getMonth() + 1}월 총 예약 수
                </span>
                <span className={styles.sidebarStatValue}>{filteredBookings.length}명</span>
              </div>
            </div>

            <button
              className={styles.sidebarAddBtn}
              onClick={() => {
                setEditingBookingId(null)
                setFormModalOpen(true)
              }}
            >
              <MdAdd size={18} />
              예약하기
            </button>
          </aside>

          <div className={styles.timelinePanel}>
            <div className={styles.timelineHeader}>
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
                <span className={styles.timelineDate}>{formatDateFull(selectedDate)}</span>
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
              <button className={styles.todayBtn} onClick={() => setSelectedDate(today)}>
                오늘
              </button>
            </div>

            <div className={styles.timelineBody}>
              <div className={styles.timelineTimeCol}>
                <div
                  className={styles.timelineTimeColInner}
                  style={{ height: `${(endHour - startHour) * HOUR_HEIGHT}px` }}
                >
                  {hourLabels.map((_, i) => {
                    const h = startHour + i
                    const period = h < 12 ? '오전' : '오후'
                    const display = `${h % 12 || 12}:00`
                    const showPeriod = i === 0 || (h < 12) !== (startHour + i - 1 < 12)
                    return (
                      <div
                        key={i}
                        className={`${styles.timeLabel} ${i === 0 ? styles.timeLabelFirst : ''}`}
                        style={{ top: `${i * HOUR_HEIGHT}px` }}
                      >
                        <span className={styles.timePeriod}>{showPeriod ? period : ''}</span>
                        <span className={styles.timeHour}>{display}</span>
                      </div>
                    )
                  })}
                  {isNowVisible && selectedDate === today && (
                    <div className={styles.nowDotOnly} style={{ top: `${nowTopPx}px` }} />
                  )}
                </div>
              </div>

              <div className={styles.timelineTrack} ref={setTrackEl}>
                <div
                  className={styles.timelineTrackInner}
                  style={{ height: `${(endHour - startHour) * HOUR_HEIGHT}px` }}
                >
                  {hourLabels.map((_, i) => (
                    <div key={i} className={styles.gridLine} style={{ top: `${i * HOUR_HEIGHT}px` }} />
                  ))}
                  {isNowVisible && selectedDate === today && (
                    <div className={styles.nowLineOnly} style={{ top: `${nowTopPx}px` }} />
                  )}
                  {laidOutBookings.map(({ booking: b, lane, laneCount }) => {
                    const laneWidth = Math.min(
                      MAX_LANE_WIDTH,
                      Math.max(MIN_LANE_WIDTH, trackWidth / laneCount)
                    )
                    return (
                    <div
                      key={b.booking_id}
                      className={styles.bookingBlock}
                      style={{
                        top: `${timeToTopPx(b.start_time, startHour)}px`,
                        height: `${Math.max(durationToPx(b.start_time, b.end_time), 24)}px`,
                        left: `${lane * laneWidth}px`,
                        width: `${laneWidth - LANE_GAP}px`,
                        background: statusColor[b.status],
                      }}
                      onClick={() => {
                        setEditingBookingId(b.booking_id)
                        setActionModalOpen(true)
                      }}
                    >
                      <span className={styles.blockCustomer}>{b.customer_name}</span>
                    </div>
                    )
                  })}
                  {dayBookingsAll.length === 0 && (
                    <p className={styles.timelineEmpty}>예약이 없습니다</p>
                  )}
                </div>
              </div>
            </div>
          </div>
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
                <span className={styles.statLabel}>수납</span>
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
                      setEditingBookingId(b.booking_id)
                      setActionModalOpen(true)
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
                setEditingBookingId(b.booking_id)
                setActionModalOpen(true)
              }}
              onStatusChange={handleStatusChange}
            />
          ))
        )}

        <button
          className={styles.fab}
          onClick={() => {
            setEditingBookingId(null)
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

      <BookingActionModal
        isOpen={actionModalOpen}
        onClose={() => {
          setActionModalOpen(false)
          setEditingBookingId(null)
        }}
        booking={editingBooking}
        onOpenDetail={() => {
          setActionModalOpen(false)
          setFormModalOpen(true)
        }}
        onPay={() => {
          setActionModalOpen(false)
          if (editingBooking) handleStatusChange(editingBooking.booking_id, 'paid')
        }}
        onInProgress={() => {
          setActionModalOpen(false)
          if (editingBooking) handleStatusChange(editingBooking.booking_id, 'in_progress')
          setEditingBookingId(null)
        }}
        onAssignStaffAndStart={(staffId, staffName) => {
          if (editingBooking) {
            updateMut.mutate({
              id: editingBooking.booking_id,
              req: {
                date: editingBooking.date,
                start_time: editingBooking.start_time,
                end_time: editingBooking.end_time,
                service_name: editingBooking.service_name,
                service_id: editingBooking.service_id,
                staff_name: staffName,
                staff_id: staffId,
                status: 'in_progress',
                note: editingBooking.note,
                total_amount: editingBooking.total_amount,
                paid_amount: editingBooking.paid_amount,
              },
            })
          }
          setActionModalOpen(false)
          setEditingBookingId(null)
        }}
        onCancel={() => {
          setActionModalOpen(false)
          if (editingBooking) handleStatusChange(editingBooking.booking_id, 'cancelled')
          setEditingBookingId(null)
        }}
        onNoShow={() => {
          setActionModalOpen(false)
          if (editingBooking) handleStatusChange(editingBooking.booking_id, 'noshow')
          setEditingBookingId(null)
        }}
        onRestore={() => {
          setActionModalOpen(false)
          if (editingBooking) handleStatusChange(editingBooking.booking_id, 'confirmed')
          setEditingBookingId(null)
        }}
      />

      <BookingFormModal
        isOpen={formModalOpen}
        onClose={() => {
          setFormModalOpen(false)
          // 취소/X/Esc로 닫을 땐 완전히 닫지 않고 첫 모달(예약 액션)로 돌아감. 신규 예약 추가일 땐 그냥 닫음
          if (editingBooking) {
            setActionModalOpen(true)
          } else {
            setEditingBookingId(null)
          }
        }}
        booking={editingBooking}
        defaultDate={selectedDate}
        onSave={handleFormSave}
        onSaveGroup={handleGroupSave}
        onUpdate={handleUpdateBooking}
        onUpdateDone={handleUpdateDone}
        onDelete={handleDelete}
        groupSiblings={editingGroupSiblings}
        onSelectBooking={setEditingBookingId}
        onDeleteGroup={handleDeleteGroup}
      />

      {paymentModalOpen && editingBookings.length > 0 && (
        <PaymentModal
          isOpen={paymentModalOpen}
          onClose={() => {
            setPaymentModalOpen(false)
            // 취소/X/Esc로 닫을 땐 완전히 닫지 않고 첫 모달(예약 액션)로 돌아감
            setActionModalOpen(true)
          }}
          bookings={editingBookings}
          onConfirm={handlePaymentConfirm}
          onSaveMemo={handleSaveMemo}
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
            {statusChipOrder.map((s) => (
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
