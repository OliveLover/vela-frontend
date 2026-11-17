import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useLocation } from 'react-router-dom'
import {
  MdCalendarMonth,
  MdChatBubbleOutline,
  MdChevronLeft,
  MdChevronRight,
  MdKeyboardArrowDown,
} from 'react-icons/md'
import Calendar from '../../../components/ui/calendar/Calendar.tsx'
import CalendarModal from '../../../components/ui/calendar/CalendarModal.tsx'
import SearchSelectField from '../../../components/ui/searchSelect/SearchSelectField.tsx'
import {
  prefetchBookings,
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
import {
  prefetchConsultations,
  useConsultations,
  useCreateConsultation,
  useDeleteConsultation,
  useUpdateConsultation,
} from '../../../features/consultations/api/useConsultations.ts'
import { consultationStatusColor } from '../../../features/consultations/constants.ts'
import type { Consultation, ConsultationFormData, ConsultationStatus } from '../../../features/consultations/types.ts'
import { useFocusTarget } from '../../../hooks/useFocusTarget.ts'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import { getPageState, savePageState } from '../../../store/pageStateStore.ts'
import BookingActionModal from './BookingActionModal.tsx'
import BookingFormModal from './BookingFormModal.tsx'
import BookingPhotosModal from './BookingPhotosModal.tsx'
import ConsultationActionModal from './ConsultationActionModal.tsx'
import ConsultationFormModal from './ConsultationFormModal.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import styles from './BookingsPage.module.css'
import PaymentModal from './PaymentModal.tsx'

type MobileTab = 'today' | 'upcoming' | 'all'

import { parseTimeMinutes } from '../../../features/bookings/timeUtils.ts'

const HOUR_HEIGHT = 42
const HALF_HOUR_HEIGHT = HOUR_HEIGHT / 2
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

function getMonthRangeFromYM(year: number, month: number): [string, string] {
  const first = new Date(year, month, 1)
  const last = new Date(year, month + 1, 0)
  return [first.toISOString().split('T')[0], last.toISOString().split('T')[0]]
}

// 인접 달(이전/다음)의 연·월을 구함 — prefetch 대상 계산용
function adjacentMonth(year: number, month: number, delta: 1 | -1): { year: number; month: number } {
  const m = month + delta
  if (m < 0) return { year: year - 1, month: 11 }
  if (m > 11) return { year: year + 1, month: 0 }
  return { year, month: m }
}

type BookingsPageState = { selectedDate: string }

export default function BookingsPage() {
  const location = useLocation()
  const fromPin = (location.state as { fromPin?: boolean } | null)?.fromPin === true
  const saved = fromPin ? getPageState<BookingsPageState>(location.pathname) : undefined
  // 알림(종모양)에서 예약 관련 알림을 클릭해서 들어왔을 때 — 그 예약이 있는 날짜로 바로 이동
  const focusDate = (location.state as { focusDate?: string } | null)?.focusDate || undefined

  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const shopId = (user ? getActiveShop(user)?.shop_id : undefined) ?? ''

  const { data: staffList = [] } = useBookableStaff(userId)
  const activeStaff = useMemo(() => staffList.filter((s) => s.is_active), [staffList])
  // 'all' | 'unassigned' | shop_user_id
  const [staffFilter, setStaffFilter] = useState('all')

  const [actionModalOpen, setActionModalOpen] = useState(false)
  const [formModalOpen, setFormModalOpen] = useState(false)
  const [photosModalOpen, setPhotosModalOpen] = useState(false)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [editingBookingId, setEditingBookingId] = useState<string | null>(null)
  const [consultationActionModalOpen, setConsultationActionModalOpen] = useState(false)
  const [consultationFormModalOpen, setConsultationFormModalOpen] = useState(false)
  const [editingConsultationId, setEditingConsultationId] = useState<string | null>(null)
  // 상담상세에서 "예약 잡기"를 눌렀을 때만 세팅됨 — BookingFormModal을 생성 모드로 열면서
  // 고객을 미리 채우고, 예약 생성 시 이 상담의 id를 함께 보냄(2026-10-11)
  const [prefillFromConsultation, setPrefillFromConsultation] = useState<
    { consultationId: string; customerId: string; customerName: string } | null
  >(null)
  // 타임라인 빈 칸을 클릭해서 열었을 때만 세팅됨 — BookingFormModal/ConsultationFormModal을
  // 생성 모드로 열면서 그 칸의 시작시간을 미리 채움(2026-11-14)
  const [prefillStartTime, setPrefillStartTime] = useState<string | undefined>(undefined)
  // 타임라인 빈 칸 클릭 시 뜨는 "예약하기"/"상담 등록" 작은 메뉴 — 열려있는 동안의 위치+시간
  const [timelineMenu, setTimelineMenu] = useState<{ x: number; y: number; time: string } | null>(null)
  const timelineMenuRef = useRef<HTMLDivElement>(null)
  const [calModalOpen, setCalModalOpen] = useState(false)
  const [selectedDate, setSelectedDate] = useState(focusDate ?? saved?.selectedDate ?? todayStr())
  // 달력이 "보여주고 있는" 연/월 — 데이터 조회 범위는 선택된 날짜가 아니라 이걸 기준으로 함.
  // 화살표/연·월 선택으로 달만 넘기고 날짜는 아직 안 눌렀을 때도 그 달 데이터를 가져오기 위함
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date(focusDate ?? saved?.selectedDate ?? todayStr())
    return { year: d.getFullYear(), month: d.getMonth() }
  })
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

  // selectedDate가 달력 바깥에서(하루씩 이동, "오늘" 버튼, 날짜 클릭 등) 다른 달로 바뀌면
  // calendarMonth(=조회 범위)도 같이 맞춰줌
  const [prevSelectedDate, setPrevSelectedDate] = useState(selectedDate)
  if (selectedDate !== prevSelectedDate) {
    setPrevSelectedDate(selectedDate)
    const d = new Date(selectedDate)
    const y = d.getFullYear()
    const m = d.getMonth()
    if (y !== calendarMonth.year || m !== calendarMonth.month) {
      setCalendarMonth({ year: y, month: m })
    }
  }

  const [monthFrom, monthTo] = getMonthRangeFromYM(calendarMonth.year, calendarMonth.month)
  const { data: bookings = [], isLoading } = useBookings(shopId, monthFrom, monthTo)
  const { data: consultations = [] } = useConsultations(shopId, monthFrom, monthTo)

  // 지금 보여주는 달의 바로 옆 달(이전/다음)을 백그라운드로 미리 당겨놓음 — 화살표로 넘길 때
  // 로딩 없이 바로 표시되게 하기 위함(이미 캐시에 있으면 React Query가 알아서 스킵함)
  const qc = useQueryClient()
  useEffect(() => {
    if (!shopId) return
    const prev = adjacentMonth(calendarMonth.year, calendarMonth.month, -1)
    const next = adjacentMonth(calendarMonth.year, calendarMonth.month, 1)
    const [prevFrom, prevTo] = getMonthRangeFromYM(prev.year, prev.month)
    const [nextFrom, nextTo] = getMonthRangeFromYM(next.year, next.month)
    prefetchBookings(qc, shopId, prevFrom, prevTo)
    prefetchBookings(qc, shopId, nextFrom, nextTo)
    prefetchConsultations(qc, shopId, prevFrom, prevTo)
    prefetchConsultations(qc, shopId, nextFrom, nextTo)
  }, [qc, shopId, calendarMonth])
  const editingConsultation = consultations.find((c) => c.consultation_id === editingConsultationId) ?? null
  // 스냅샷으로 들고 있으면 모달이 열려있는 동안 상태가 바뀌어도 갱신이 안 되니, id만 들고 목록에서 매번 최신값을 찾음
  // (필터링과 무관하게 항상 전체 목록에서 찾아야 필터를 바꿔도 열려있던 모달이 안 깨짐)
  const editingBooking = bookings.find((b) => b.booking_id === editingBookingId) ?? null

  // 알림(종모양)에서 예약 관련 알림을 클릭해서 들어왔을 때 — 그 예약이 로드되자마자 상세 모달을 열어줌
  // (selectedDate/calendarMonth는 위에서 이미 focusDate로 맞춰둬서, 이 시점엔 해당 날짜의 예약이 로드돼 있음)
  useFocusTarget(
    bookings,
    (b) => b.booking_id,
    (b) => {
      setEditingBookingId(b.booking_id)
      setActionModalOpen(true)
    }
  )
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

  const filteredConsultations = useMemo(() => {
    if (staffFilter === 'all') return consultations
    if (staffFilter === 'unassigned') return consultations.filter((c) => !c.staff_id)
    return consultations.filter((c) => c.staff_id === staffFilter)
  }, [consultations, staffFilter])

  const createMut = useCreateBooking(shopId)
  const createGroupMut = useCreateBookingGroup(shopId)
  const updateMut = useUpdateBooking(shopId)
  const deleteMut = useDeleteBooking(shopId)
  const paymentMut = useProcessPayment(shopId)

  const createConsultationMut = useCreateConsultation(shopId)
  const updateConsultationMut = useUpdateConsultation(shopId)
  const deleteConsultationMut = useDeleteConsultation(shopId)

  const startHour = OPERATING_START_HOUR
  const endHour = OPERATING_END_HOUR

  // 30분 단위 눈금 — { hour, minute } 튜플 목록. :00/:30 마다 하나씩, 마지막 한 칸은 endHour 끝선
  const timeTicks = useMemo(
    () =>
      Array.from({ length: (endHour - startHour) * 2 + 1 }, (_, i) => {
        const totalMin = i * 30
        return { hour: startHour + Math.floor(totalMin / 60), minute: totalMin % 60 }
      }),
    [startHour, endHour]
  )

  // 타임라인 빈 칸 클릭 → 클릭한 위치를 가장 가까운 30분 단위로 내림해서, 그 시간으로
  // "예약하기"/"상담 등록" 중 고를 수 있는 작은 메뉴를 띄움(윈도우 탐색기 빈 공간 우클릭
  // 메뉴와 같은 패턴, 2026-11-14). 예약/상담 블록 자신의 onClick이 stopPropagation하므로,
  // 여기로 버블링되는 건 항상 빈 칸 클릭만임
  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const offsetY = e.clientY - rect.top
    const minutesFromStart = (offsetY / HOUR_HEIGHT) * 60
    const absMinutes = startHour * 60 + minutesFromStart
    const snapped = Math.min(
      Math.max(Math.floor(absMinutes / 30) * 30, startHour * 60),
      endHour * 60 - 30
    )
    const hh = String(Math.floor(snapped / 60)).padStart(2, '0')
    const mm = String(snapped % 60).padStart(2, '0')
    // 화면 오른쪽/아래 끝에서 잘리지 않게 살짝 보정
    const x = Math.min(e.clientX, window.innerWidth - 170)
    const y = Math.min(e.clientY, window.innerHeight - 100)
    setTimelineMenu({ x, y, time: `${hh}:${mm}` })
  }

  useEffect(() => {
    if (!timelineMenu) return
    const handleOutside = (ev: MouseEvent) => {
      if (timelineMenuRef.current && !timelineMenuRef.current.contains(ev.target as Node)) {
        setTimelineMenu(null)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [timelineMenu])

  const nowTopPx = timeToTopPx(
    `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    startHour
  )
  const isNowVisible = now.getHours() >= startHour && now.getHours() < endHour

  // 미니 캘린더 점 — 예약/상담 종류 구분 없이, 둘 중 하나라도 있으면 점 하나만 표시(2026-11-08, 일단 단순하게)
  const bookingDates = new Set(filteredBookings.map((b) => b.date))
  const consultationDates = new Set(filteredConsultations.map((c) => c.date))
  const calendarEvents = Array.from(new Set([...bookingDates, ...consultationDates])).map((date) => ({
    date,
  }))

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
  const dayConsultationsAll = filteredConsultations.filter((c) => c.date === selectedDate)

  // 예약 블록과 상담 블록을 같은 타임라인 레인에 나란히 배치하기 위한 공통 모양(2026-10-11) —
  // 레인 배정 알고리즘 자체는 start_time/end_time/id 3개만 읽으므로 안 바꿔도 됨
  type TimelineItem =
    | { kind: 'booking'; id: string; start_time: string; end_time: string; data: Booking }
    | { kind: 'consultation'; id: string; start_time: string; end_time: string; data: Consultation }

  const dayTimelineItems = useMemo<TimelineItem[]>(
    () => [
      ...dayBookingsAll.map((b) => ({ kind: 'booking' as const, id: b.booking_id, start_time: b.start_time, end_time: b.end_time, data: b })),
      ...dayConsultationsAll.map((c) => ({ kind: 'consultation' as const, id: c.consultation_id, start_time: c.start_time, end_time: c.end_time, data: c })),
    ],
    [dayBookingsAll, dayConsultationsAll]
  )

  // 하루 타임라인에서 겹치는 예약/상담은 옆으로 나란히 배치 (직원 구분 없이 시간대만 기준)
  const laidOutBookings = useMemo(() => {
    type Placed = { item: TimelineItem; lane: number; startMin: number; endMin: number }
    // id를 최종 타이브레이커로 둬서, 시작/종료 시간이 완전히 같은 블록끼리도 매 렌더마다
    // 같은 순서로 정렬됨 — 안 그러면 서버가 준 배열 순서가 흔들릴 때 레인이 바뀌면서 블록이
    // 화면에서 위치를 바꿔가며 깜빡이는 것처럼 보임
    const sorted = [...dayTimelineItems].sort(
      (a, b) =>
        parseTimeMinutes(a.start_time) - parseTimeMinutes(b.start_time) ||
        parseTimeMinutes(a.end_time) - parseTimeMinutes(b.end_time) ||
        a.id.localeCompare(b.id)
    )

    const clusters: Placed[][] = []
    let currentCluster: Placed[] = []
    let clusterEnd = -Infinity

    for (const item of sorted) {
      const startMin = parseTimeMinutes(item.start_time)
      const endMin = parseTimeMinutes(item.end_time)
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
      currentCluster.push({ item, lane, startMin, endMin })
      clusterEnd = Math.max(clusterEnd, endMin)
    }
    if (currentCluster.length > 0) clusters.push(currentCluster)

    return clusters.flatMap((cluster) => {
      const laneCount = Math.max(...cluster.map((p) => p.lane)) + 1
      return cluster.map((p) => ({ item: p.item, lane: p.lane, laneCount }))
    })
  }, [dayTimelineItems])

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
    createMut.mutate({ ...data, shop_id: shopId, consultation_id: prefillFromConsultation?.consultationId })
    setFormModalOpen(false)
    setEditingBookingId(null)
    setPrefillFromConsultation(null)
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

  // 상담 생성 — 상담은 서비스/그룹 개념이 없어 항상 단건 생성
  const handleConsultationFormSave = (data: ConsultationFormData) => {
    createConsultationMut.mutate({ ...data, shop_id: shopId })
    setConsultationFormModalOpen(false)
    setEditingConsultationId(null)
  }

  const handleConsultationUpdate = (consultationId: string, data: ConsultationFormData) => {
    updateConsultationMut.mutate({
      id: consultationId,
      req: {
        date: data.date,
        start_time: data.start_time,
        end_time: data.end_time,
        staff_id: data.staff_id,
        status: data.status,
        note: data.note,
      },
    })
    setConsultationFormModalOpen(false)
    setEditingConsultationId(null)
  }

  const handleConsultationStatusChange = (consultationId: string, status: ConsultationStatus) => {
    const consultation = consultations.find((c) => c.consultation_id === consultationId)
    if (!consultation) return
    updateConsultationMut.mutate({
      id: consultationId,
      req: {
        date: consultation.date,
        start_time: consultation.start_time,
        end_time: consultation.end_time,
        staff_id: consultation.staff_id,
        status,
        note: consultation.note,
      },
    })
  }

  const handleConsultationDelete = (consultationId: string) => {
    deleteConsultationMut.mutate(consultationId)
    setConsultationFormModalOpen(false)
    setConsultationActionModalOpen(false)
    setEditingConsultationId(null)
  }

  // 상담상세에서 "예약 잡기" — 상담 모달을 닫고 예약 생성 모달을 고객 미리 채운 채로 염
  const handleConvertToBooking = (consultation: Consultation) => {
    setConsultationFormModalOpen(false)
    setConsultationActionModalOpen(false)
    setEditingConsultationId(null)
    setPrefillFromConsultation({
      consultationId: consultation.consultation_id,
      customerId: consultation.customer_id,
      customerName: consultation.customer_name,
    })
    setEditingBookingId(null)
    setPrefillStartTime(undefined)
    setFormModalOpen(true)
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
              initialYear={calendarMonth.year}
              initialMonth={calendarMonth.month}
              onDateClick={(date) => setSelectedDate(date)}
              onMonthChange={(year, month) => setCalendarMonth({ year, month })}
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
                  {calendarMonth.month + 1}월 총 예약 수
                </span>
                <span className={styles.sidebarStatValue}>{filteredBookings.length}명</span>
              </div>
              <div className={styles.sidebarStatRow}>
                <span className={styles.sidebarStatLabel}>오늘 상담 수</span>
                <span className={styles.sidebarStatValue}>
                  {filteredConsultations.filter((c) => c.date === today).length}명
                </span>
              </div>
              <div className={styles.sidebarStatRow}>
                <span className={styles.sidebarStatLabel}>
                  {calendarMonth.month + 1}월 총 상담 수
                </span>
                <span className={styles.sidebarStatValue}>{filteredConsultations.length}명</span>
              </div>
            </div>

            <div className={styles.sidebarAddBtnRow}>
              <button
                className={styles.sidebarAddBtn}
                onClick={() => {
                  setEditingBookingId(null)
                  setPrefillStartTime(undefined)
                  setFormModalOpen(true)
                }}
              >
                <MdCalendarMonth size={18} />
                예약하기
              </button>
              <button
                className={`${styles.sidebarAddBtn} ${styles.sidebarAddBtnSecondary}`}
                onClick={() => {
                  setEditingConsultationId(null)
                  setPrefillStartTime(undefined)
                  setConsultationFormModalOpen(true)
                }}
              >
                <MdChatBubbleOutline size={18} />
                상담 등록
              </button>
            </div>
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
                  {timeTicks.map(({ hour: h, minute: m }, i) => {
                    const period = h < 12 ? '오전' : '오후'
                    const display = `${h % 12 || 12}:${String(m).padStart(2, '0')}`
                    const prevHour = i === 0 ? h : timeTicks[i - 1].hour
                    const showPeriod = i === 0 || (h < 12) !== (prevHour < 12)
                    return (
                      <div
                        key={i}
                        className={`${styles.timeLabel} ${i === 0 ? styles.timeLabelFirst : ''} ${m !== 0 ? styles.timeLabelHalf : ''}`}
                        style={{ top: `${i * HALF_HOUR_HEIGHT}px` }}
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
                  onClick={handleTimelineClick}
                >
                  {timeTicks.map(({ minute: m }, i) => (
                    <div
                      key={i}
                      className={`${styles.gridLine} ${m !== 0 ? styles.gridLineHalf : ''}`}
                      style={{ top: `${i * HALF_HOUR_HEIGHT}px` }}
                    />
                  ))}
                  {isNowVisible && selectedDate === today && (
                    <div className={styles.nowLineOnly} style={{ top: `${nowTopPx}px` }} />
                  )}
                  {laidOutBookings.map(({ item, lane, laneCount }) => {
                    const laneWidth = Math.min(
                      MAX_LANE_WIDTH,
                      Math.max(MIN_LANE_WIDTH, trackWidth / laneCount)
                    )
                    const isConsultation = item.kind === 'consultation'
                    return (
                    <div
                      key={item.id}
                      className={`${styles.bookingBlock} ${isConsultation ? styles.bookingBlockConsultation : ''}`}
                      style={{
                        top: `${timeToTopPx(item.start_time, startHour)}px`,
                        height: `${Math.max(durationToPx(item.start_time, item.end_time), 24)}px`,
                        left: `${lane * laneWidth}px`,
                        width: `${laneWidth - LANE_GAP}px`,
                        background: isConsultation
                          ? consultationStatusColor[item.data.status]
                          : statusColor[item.data.status],
                      }}
                      onClick={(e) => {
                        e.stopPropagation()
                        if (isConsultation) {
                          setEditingConsultationId(item.id)
                          setConsultationActionModalOpen(true)
                        } else {
                          setEditingBookingId(item.id)
                          setActionModalOpen(true)
                        }
                      }}
                    >
                      <span className={styles.blockCustomer}>
                        {isConsultation ? '[상담] ' : ''}{item.data.customer_name}
                      </span>
                    </div>
                    )
                  })}
                  {dayTimelineItems.length === 0 && (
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

        {!mobileSelectedDate && mobileTab === 'all' ? (
          // '전체' 탭은 사실 전체 기간이 아니라 달력에 표시 중인 "그 달"만 보여주는 거라, 어느
          // 달인지와 달을 바꿀 수 있는 화살표를 붙여서 명확히 함(2026-11-17)
          <div className={styles.mobileMonthNav}>
            <button
              className={styles.mobileMonthNavBtn}
              onClick={() => setCalendarMonth(adjacentMonth(calendarMonth.year, calendarMonth.month, -1))}
            >
              <MdChevronLeft size={20} />
            </button>
            <button className={styles.mobileSectionTitle} onClick={() => setCalModalOpen(true)}>
              <span className={styles.mobileSectionLabel}>
                {calendarMonth.year}년 {calendarMonth.month + 1}월
              </span>
            </button>
            <button
              className={styles.mobileMonthNavBtn}
              onClick={() => setCalendarMonth(adjacentMonth(calendarMonth.year, calendarMonth.month, 1))}
            >
              <MdChevronRight size={20} />
            </button>
          </div>
        ) : (
          <button
            className={styles.mobileSectionTitle}
            onClick={() => setCalModalOpen(true)}
          >
            <span className={styles.mobileSectionLabel}>
              {mobileSelectedDate
                ? formatDateFull(mobileSelectedDate)
                : mobileTab === 'today'
                  ? '오늘'
                  : '예정'}
            </span>
            {!mobileSelectedDate && mobileTab === 'today' && (
              <span className={styles.mobileSectionDate}>
                {formatDateShort(today)}
              </span>
            )}
          </button>
        )}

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
          className={`${styles.fab} ${styles.fabSecondary}`}
          onClick={() => {
            setEditingConsultationId(null)
            setPrefillStartTime(undefined)
            setConsultationFormModalOpen(true)
          }}
        >
          <MdChatBubbleOutline size={22} />
        </button>
        <button
          className={styles.fab}
          onClick={() => {
            setEditingBookingId(null)
            setPrefillStartTime(undefined)
            setFormModalOpen(true)
          }}
        >
          <MdCalendarMonth size={22} />
        </button>
      </div>

      {timelineMenu && (
        <div
          ref={timelineMenuRef}
          className={styles.timelineMenu}
          style={{ left: timelineMenu.x, top: timelineMenu.y }}
        >
          <button
            type="button"
            className={styles.timelineMenuItem}
            onClick={() => {
              setPrefillStartTime(timelineMenu.time)
              setEditingBookingId(null)
              setFormModalOpen(true)
              setTimelineMenu(null)
            }}
          >
            <MdCalendarMonth size={16} />
            예약하기
          </button>
          <button
            type="button"
            className={styles.timelineMenuItem}
            onClick={() => {
              setPrefillStartTime(timelineMenu.time)
              setEditingConsultationId(null)
              setConsultationFormModalOpen(true)
              setTimelineMenu(null)
            }}
          >
            <MdChatBubbleOutline size={16} />
            상담 등록
          </button>
        </div>
      )}

      <CalendarModal
        isOpen={calModalOpen}
        onClose={() => setCalModalOpen(false)}
        events={calendarEvents}
        selectedDate={selectedDate}
        initialYear={calendarMonth.year}
        initialMonth={calendarMonth.month}
        onDateSelect={handleDateSelect}
        onMonthChange={(year, month) => setCalendarMonth({ year, month })}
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
        onAddPhoto={() => {
          setActionModalOpen(false)
          setPhotosModalOpen(true)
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

      <BookingPhotosModal
        isOpen={photosModalOpen}
        onClose={() => {
          setPhotosModalOpen(false)
          // 예약상세와 같은 패턴 — X/Esc/오버레이 클릭으로 닫으면 첫 모달(예약 액션)로 돌아감
          if (editingBooking) setActionModalOpen(true)
          else setEditingBookingId(null)
        }}
        groupId={editingBooking?.booking_group_id ?? editingBooking?.booking_id}
        customerId={editingBooking?.customer_id ?? ''}
        customerName={editingBooking?.customer_name ?? ''}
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
        prefillCustomer={
          prefillFromConsultation
            ? { customer_id: prefillFromConsultation.customerId, customer_name: prefillFromConsultation.customerName }
            : undefined
        }
        defaultStartTime={prefillStartTime}
      />

      <ConsultationActionModal
        isOpen={consultationActionModalOpen}
        onClose={() => {
          setConsultationActionModalOpen(false)
          setEditingConsultationId(null)
        }}
        consultation={editingConsultation}
        onOpenDetail={() => {
          setConsultationActionModalOpen(false)
          setConsultationFormModalOpen(true)
        }}
        onInProgress={() => {
          setConsultationActionModalOpen(false)
          if (editingConsultation) handleConsultationStatusChange(editingConsultation.consultation_id, 'in_progress')
          setEditingConsultationId(null)
        }}
        onAssignStaffAndStart={(staffId) => {
          if (editingConsultation) {
            updateConsultationMut.mutate({
              id: editingConsultation.consultation_id,
              req: {
                date: editingConsultation.date,
                start_time: editingConsultation.start_time,
                end_time: editingConsultation.end_time,
                staff_id: staffId,
                status: 'in_progress',
                note: editingConsultation.note,
              },
            })
          }
          setConsultationActionModalOpen(false)
          setEditingConsultationId(null)
        }}
        onCancel={() => {
          setConsultationActionModalOpen(false)
          if (editingConsultation) handleConsultationStatusChange(editingConsultation.consultation_id, 'cancelled')
          setEditingConsultationId(null)
        }}
        onNoShow={() => {
          setConsultationActionModalOpen(false)
          if (editingConsultation) handleConsultationStatusChange(editingConsultation.consultation_id, 'noshow')
          setEditingConsultationId(null)
        }}
        onRestore={() => {
          setConsultationActionModalOpen(false)
          if (editingConsultation) handleConsultationStatusChange(editingConsultation.consultation_id, 'confirmed')
          setEditingConsultationId(null)
        }}
        onCreateBooking={() => {
          setConsultationActionModalOpen(false)
          if (editingConsultation) handleConvertToBooking(editingConsultation)
        }}
      />

      <ConsultationFormModal
        isOpen={consultationFormModalOpen}
        onClose={() => {
          setConsultationFormModalOpen(false)
          if (editingConsultation) {
            setConsultationActionModalOpen(true)
          } else {
            setEditingConsultationId(null)
          }
        }}
        consultation={editingConsultation}
        defaultDate={selectedDate}
        onSave={handleConsultationFormSave}
        onUpdate={handleConsultationUpdate}
        onDelete={handleConsultationDelete}
        onConvertToBooking={handleConvertToBooking}
        defaultStartTime={prefillStartTime}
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
