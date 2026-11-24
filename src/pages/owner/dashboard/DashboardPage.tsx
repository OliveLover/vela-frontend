import { useEffect, useRef, useState } from 'react'
import { GiIsland, GiSailboat } from 'react-icons/gi'
import {
  MdAttachMoney,
  MdCalendarToday,
  MdCancel,
  MdChatBubbleOutline,
  MdChevronLeft,
  MdChevronRight,
  MdCloud,
  MdGroups,
  MdNightlightRound,
  MdPeople,
  MdPersonOff,
  MdWarning,
  MdWbSunny,
} from 'react-icons/md'
import {
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import Calendar from '../../../components/ui/calendar/Calendar.tsx'
import CalendarModal from '../../../components/ui/calendar/CalendarModal.tsx'
import { useBookings, useDeleteBooking, useProcessPayment, useUpdateBooking } from '../../../features/bookings/api/useBookings.ts'
import { statusColor } from '../../../features/bookings/constants.ts'
import type { BookingFormData, BookingStatus, ProcessPaymentInput } from '../../../features/bookings/types.ts'
import BookingActionModal from '../../shared/bookings/BookingActionModal.tsx'
import BookingFormModal from '../../shared/bookings/BookingFormModal.tsx'
import PaymentModal from '../../shared/bookings/PaymentModal.tsx'
import ConsultationActionModal from '../../shared/bookings/ConsultationActionModal.tsx'
import ConsultationFormModal from '../../shared/bookings/ConsultationFormModal.tsx'
import TreatmentHistoryModal from '../../shared/customers/TreatmentHistoryModal.tsx'
import { useConsultations, useDeleteConsultation, useUpdateConsultation } from '../../../features/consultations/api/useConsultations.ts'
import { consultationStatusColor } from '../../../features/consultations/constants.ts'
import type { ConsultationFormData, ConsultationStatus } from '../../../features/consultations/types.ts'
import { useDashboard, useDashboardRangeStats, useYearlyDashboardSeries } from '../../../features/dashboard/api/useDashboard.ts'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import type { DashboardGranularity } from '../../../features/dashboard/types.ts'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import { useThemeStore } from '../../../store/themeStore.ts'
import styles from './DashboardPage.module.css'

const GRANULARITY_OPTIONS: { label: string; value: DashboardGranularity }[] = [
  { label: '일별', value: 'day' },
  { label: '월별', value: 'month' },
  { label: '연별', value: 'year' },
]

// 하루 진행률 — 다크 모드 하늘에 뿌릴 별 위치(%) + 반짝임 애니메이션 딜레이를 고정값으로 미리 둠
const PROGRESS_STARS = [
  { top: '15%', left: '14%', delay: 0 },
  { top: '35%', left: '28%', delay: 0.4 },
  { top: '12%', left: '44%', delay: 0.8 },
  { top: '40%', left: '58%', delay: 1.2 },
  { top: '18%', left: '68%', delay: 0.6 },
  { top: '38%', left: '36%', delay: 1.5 },
]

// 일별 탭 상태별 보드 — BookingsPage.tsx의 statusLabel과 달리 'paid'만 "수납완료"로 다르게 표기
// (대시보드에선 "결제"보다 그 의미가 더 분명해서), 색은 BookingsPage.tsx의 statusColor를 그대로 씀
const DAY_STATUS_COLUMNS: { key: BookingStatus; label: string }[] = [
  { key: 'confirmed', label: '예약' },
  { key: 'in_progress', label: '시술중' },
  { key: 'paid', label: '수납완료' },
  { key: 'unpaid', label: '미수금' },
  { key: 'cancelled', label: '취소' },
  { key: 'noshow', label: '노쇼' },
]

// 상담도 같은 칸반 보드에 이어서 — 취소/노쇼는 예약 쪽 컬럼과 라벨이 겹쳐서 헷갈리지 않게
// "상담 "을 붙임(색은 consultationStatusColor — 예약과 구분되는 보라 계열)
const DAY_CONSULTATION_COLUMNS: { key: ConsultationStatus; label: string }[] = [
  { key: 'confirmed', label: '상담' },
  { key: 'in_progress', label: '상담중' },
  { key: 'cancelled', label: '상담 취소' },
  { key: 'noshow', label: '상담 노쇼' },
]

// 월별/연별 탭 파이 그래프 색 — 앱 테마(--color-primary 계열 인디고/블루)에 맞춰 남색→청록까지
// 밝기/색조를 단계적으로 바꿔가며 구성(같은 "푸른 계열"이면서도 조각끼리는 구분되게)
const YEAR_SERVICE_COLORS = ['#312e81', '#4338ca', '#2563eb', '#0ea5e9', '#06b6d4', '#0d9488']
const YEAR_COLORS = ['#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#a855f7']
const PAYMENT_METHOD_LABELS: Record<string, string> = { CARD: '카드', CASH: '현금', TRANSFER: '계좌이체' }
const PAYMENT_METHOD_COLORS: Record<string, string> = { CARD: '#6366f1', CASH: '#22c55e', TRANSFER: '#f59e0b' }
const CURRENT_YEAR = new Date().getFullYear()
// 겹쳐보기 칩(월별 매출 카드)과 날짜 칩의 연도 드롭다운(연별 탭) 둘 다 이 범위를 같이 씀
const SELECTABLE_YEARS = Array.from({ length: 5 }, (_, i) => CURRENT_YEAR - i)

function formatPrice(amount: number) {
  if (amount >= 100000000) return `${(amount / 100000000).toFixed(1)}억원`
  if (amount >= 10000) return `${(amount / 10000).toFixed(0)}만원`
  return `${amount.toLocaleString()}원`
}

function formatPriceFull(amount: number) {
  return `₩${amount.toLocaleString()}`
}

// toISOString()은 UTC 기준이라 자정 근처(예: KST면 UTC보다 9시간 빠름)에 날짜가 하루
// 밀리는 문제가 있어서, 로컬 날짜 그대로 "YYYY-MM-DD" 문자열로 만드는 용도로 둠
function toLocalDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function todayStr() {
  return toLocalDateStr(new Date())
}

// 하루 진행률 장면의 시계 표시용 — HH:MM:SS
function formatClock(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

// 1초마다 갱신되는 시계 — Dashboard 컴포넌트 안에 state로 두면 매초 페이지 전체가 다시
// 렌더링되면서 연별/기간조회 탭의 원형그래프까지 매초 데이터 배열이 새로 만들어져 애니메이션이
// 계속 재시작되는(=그리는 게 느려 보이는) 원인이 됐음. 그래서 똑딱거림을 이 작은 컴포넌트
// 안에만 가두고, 부모(Dashboard)는 전혀 다시 렌더링되지 않게 함
function LiveClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])
  return <span className={styles.progressClock}>{formatClock(now)}</span>
}

// 기간 조회 달력에 예약 있는 날짜를 점으로 표시하기 위한 "보고 있는 달" 범위 계산
function getMonthRangeFromYM(year: number, month: number): [string, string] {
  const first = new Date(year, month, 1)
  const last = new Date(year, month + 1, 0)
  return [toLocalDateStr(first), toLocalDateStr(last)]
}

function shiftRefDate(date: string, granularity: DashboardGranularity, delta: 1 | -1): string {
  const d = new Date(`${date}T00:00:00`)
  if (granularity === 'day') d.setDate(d.getDate() + delta)
  else if (granularity === 'month') d.setMonth(d.getMonth() + delta)
  else d.setFullYear(d.getFullYear() + delta)
  return toLocalDateStr(d)
}

// 아직 안 온 미래로는 다음 버튼으로 못 넘어가게(오늘/이번달/올해가 상한) — 단위별로 날짜
// 문자열 앞자리만 비교(day="YYYY-MM-DD" 전체, month="YYYY-MM", year="YYYY")
function isNextDisabled(date: string, granularity: DashboardGranularity): boolean {
  const today = todayStr()
  if (granularity === 'day') return date >= today
  if (granularity === 'month') return date.slice(0, 7) >= today.slice(0, 7)
  return date.slice(0, 4) >= today.slice(0, 4)
}

function formatRefDateLabel(date: string, granularity: DashboardGranularity): string {
  const d = new Date(`${date}T00:00:00`)
  if (granularity === 'day') {
    return d.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' })
  }
  if (granularity === 'month') {
    return d.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long' })
  }
  return `${d.getFullYear()}년`
}

// 예약/상담 카드의 담당자 아바타 — 사진이 있으면 이미지로, 없으면 이름 이니셜로 보여줌(2026-11-24)
function StaffAvatar({ name, pictureUrl }: { name: string | null | undefined; pictureUrl?: string | null }) {
  if (pictureUrl) {
    return <img src={pictureUrl} alt="" className={styles.statCardAvatarImg} />
  }
  return <div className={styles.statCardAvatar}>{name ? name[0] : '?'}</div>
}

const chartTooltipStyle = {
  background: 'var(--color-bg)',
  border: '0.5px solid var(--color-border)',
  borderRadius: 8,
  fontSize: 13,
}

export default function Dashboard() {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const shopId = (user ? getActiveShop(user)?.shop_id : undefined) ?? ''
  const theme = useThemeStore((s) => s.theme)
  const [granularity, setGranularity] = useState<DashboardGranularity>('day')
  const [refDate, setRefDate] = useState(() => todayStr())
  const [calendarModalOpen, setCalendarModalOpen] = useState(false)
  const [yearPickerOpen, setYearPickerOpen] = useState(false)
  // 월별 탭도 연별처럼 일 단위 전체 달력 대신 연도+월만 고르는 간단한 드롭다운을 씀
  const [monthPickerOpen, setMonthPickerOpen] = useState(false)
  const [monthPickerYear, setMonthPickerYear] = useState(() => Number(todayStr().slice(0, 4)))
  const yearPickerRef = useRef<HTMLDivElement>(null)
  const [selectedYears, setSelectedYears] = useState<number[]>(() => [CURRENT_YEAR, CURRENT_YEAR - 1])
  const [showRevenue, setShowRevenue] = useState(true)
  const [showVisited, setShowVisited] = useState(true)
  // 기간 조회 기본값 — 빈 상태로 뒀다가 날짜를 골라야만 보이게 하지 않고, 처음부터 이번 달
  // 전체 범위로 바로 집계가 보이게 함(달력 클릭으로 원하는 범위로 바꿀 수 있음)
  const [rangeStart, setRangeStart] = useState<string | null>(() => getMonthRangeFromYM(new Date().getFullYear(), new Date().getMonth())[0])
  const [rangeEnd, setRangeEnd] = useState<string | null>(() => getMonthRangeFromYM(new Date().getFullYear(), new Date().getMonth())[1])
  // true = 방금 하루만 찍은 상태(rangeStart===rangeEnd)라 다음 클릭이 그 범위를 넓혀줌,
  // false = 이미 범위가 확정돼서 다음 클릭은 새로 시작
  const [rangeSelecting, setRangeSelecting] = useState(false)
  const today = new Date()
  const [rangeCalendarMonth, setRangeCalendarMonth] = useState({ year: today.getFullYear(), month: today.getMonth() })

  // 월별 탭 상단 네비(◀ 2026년 11월 ▶)로 보고 있는 달이 바뀌면 기간 조회도 그 달을 따라가게 함
  // (안 그러면 위 요약카드는 바뀐 달인데 기간 조회 달력은 예전 달에 멈춰 있는 것처럼 보임) — 렌더
  // 중 상태를 맞추는 방식(React 권장 패턴)이라 별도 useEffect 없이 다음 렌더에 바로 반영됨
  const [syncedRangeMonth, setSyncedRangeMonth] = useState(() => refDate.slice(0, 7))
  if (granularity === 'month' && refDate.slice(0, 7) !== syncedRangeMonth) {
    setSyncedRangeMonth(refDate.slice(0, 7))
    const d = new Date(`${refDate}T00:00:00`)
    const [monthFrom, monthTo] = getMonthRangeFromYM(d.getFullYear(), d.getMonth())
    setRangeStart(monthFrom)
    setRangeEnd(monthTo)
    setRangeSelecting(false)
    setRangeCalendarMonth({ year: d.getFullYear(), month: d.getMonth() })
  }

  const { data, isLoading } = useDashboard(userId, granularity, refDate)
  const yearSeriesResults = useYearlyDashboardSeries(userId, selectedYears)
  const { data: rangeData, isLoading: rangeLoading, isFetching: rangeFetching } = useDashboardRangeStats(userId, rangeStart, rangeEnd)
  const [rangeCalMonthFrom, rangeCalMonthTo] = getMonthRangeFromYM(rangeCalendarMonth.year, rangeCalendarMonth.month)
  const { data: rangeCalendarBookings = [] } = useBookings(shopId, rangeCalMonthFrom, rangeCalMonthTo)
  const rangeCalendarEvents = Array.from(new Set(rangeCalendarBookings.map((b) => b.date))).map((date) => ({ date }))
  // 일별 탭 상태별 보드용 — 일별 탭일 때만 실제로 요청되게(다른 탭에선 from/to를 비워 비활성화)
  const dayBoardDate = granularity === 'day' ? refDate : ''
  const { data: dayBookings = [] } = useBookings(shopId, dayBoardDate, dayBoardDate)
  const { data: dayConsultations = [] } = useConsultations(shopId, dayBoardDate, dayBoardDate)
  const isMobile = useIsMobile(767)

  // 일별 탭 상태별 보드에서 예약 카드를 클릭하면 뜨는 모달들 — BookingsPage.tsx의 액션 모달
  // 스택과 완전히 같은 패턴(생성/그룹 수정은 대시보드에선 필요 없어서 수정 전용으로만 연결)
  const [editingBookingId, setEditingBookingId] = useState<string | null>(null)
  const [actionModalOpen, setActionModalOpen] = useState(false)
  const [formModalOpen, setFormModalOpen] = useState(false)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [photosModalOpen, setPhotosModalOpen] = useState(false)
  const editingBooking = dayBookings.find((b) => b.booking_id === editingBookingId) ?? null
  const updateMut = useUpdateBooking(shopId)
  const deleteMut = useDeleteBooking(shopId)
  const paymentMut = useProcessPayment(shopId)

  const handleStatusChange = (bookingId: string, status: BookingStatus) => {
    const booking = dayBookings.find((b) => b.booking_id === bookingId)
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

  const handleUpdateBooking = (bookingId: string, data: BookingFormData) => {
    const target = dayBookings.find((b) => b.booking_id === bookingId)
    if (!target) return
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

  const handleDelete = (bookingId: string) => {
    deleteMut.mutate(bookingId)
    setFormModalOpen(false)
    setActionModalOpen(false)
    setEditingBookingId(null)
  }

  const handleSaveMemo = (bookingId: string, note: string) => {
    const booking = dayBookings.find((b) => b.booking_id === bookingId)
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

  const handlePaymentConfirm = (bookingId: string, data: ProcessPaymentInput) => {
    paymentMut.mutate({ id: bookingId, req: data })
    setPaymentModalOpen(false)
    setFormModalOpen(false)
    setEditingBookingId(null)
  }

  // 상담 칸반 카드를 눌렀을 때 뜨는 모달들 — 위 예약 쪽과 같은 패턴(결제 개념이 없어서 그만큼
  // 간단함). "예약 잡기"는 대시보드에서는 범위 밖이라 모달만 닫음(상세 화면인 BookingsPage에서
  // 하도록 유도)
  const [editingConsultationId, setEditingConsultationId] = useState<string | null>(null)
  const [consultationActionModalOpen, setConsultationActionModalOpen] = useState(false)
  const [consultationFormModalOpen, setConsultationFormModalOpen] = useState(false)
  const editingConsultation = dayConsultations.find((c) => c.consultation_id === editingConsultationId) ?? null
  const updateConsultationMut = useUpdateConsultation(shopId)
  const deleteConsultationMut = useDeleteConsultation(shopId)

  const handleConsultationStatusChange = (consultationId: string, status: ConsultationStatus) => {
    const consultation = dayConsultations.find((c) => c.consultation_id === consultationId)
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

  const handleConsultationDelete = (consultationId: string) => {
    deleteConsultationMut.mutate(consultationId)
    setConsultationFormModalOpen(false)
    setConsultationActionModalOpen(false)
    setEditingConsultationId(null)
  }

  // 기간 조회 달력 — 한 번 클릭하면 그 하루치가 바로 보이고(시작=종료=그 날), 이어서 한 번 더
  // 클릭하면 그 범위로 넓어짐(시작일보다 앞선 날짜를 고르면 둘을 바꿔 순서를 맞춤). 범위가 이미
  // 확정된 뒤 다시 클릭하면 새로 하루부터 다시 시작
  function handleRangeDateClick(date: string) {
    if (!rangeSelecting || !rangeStart) {
      setRangeStart(date)
      setRangeEnd(date)
      setRangeSelecting(true)
      return
    }
    if (date < rangeStart) {
      setRangeStart(date)
    } else {
      setRangeEnd(date)
    }
    setRangeSelecting(false)
  }

  // 연별/월별 탭에서 날짜 칩을 눌렀을 때 뜨는 연도/월 드롭다운 — 바깥을 누르면 닫힘
  useEffect(() => {
    if (!yearPickerOpen && !monthPickerOpen) return
    const handler = (e: MouseEvent) => {
      if (!yearPickerRef.current?.contains(e.target as Node)) {
        setYearPickerOpen(false)
        setMonthPickerOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [yearPickerOpen, monthPickerOpen])

  if (isLoading || !data) {
    return (
      <div className={styles.pageLoader}>
        <Spinner />
      </div>
    )
  }

  const serviceTotal = data.service_popularity.reduce((sum, s) => sum + s.count, 0) || 1
  const PIE_TOP_COUNT = 6
  // service_popularity는 이미 활성 탭 기간(그 날/그 달/그 해)으로 범위가 잡혀 와서,
  // 월별/연별 탭 둘 다 같은 상위 6개+기타 집계 방식을 그대로 재사용함
  const servicePieData = (() => {
    const top = data.service_popularity.slice(0, PIE_TOP_COUNT)
    const restCount = data.service_popularity.slice(PIE_TOP_COUNT).reduce((sum, s) => sum + s.count, 0)
    return restCount > 0 ? [...top, { service_name: '기타', count: restCount }] : top
  })()
  const paymentMethodTotal = (data.year_payment_method_totals ?? []).reduce((sum, p) => sum + p.amount, 0) || 1
  const rangePaymentMethodTotal = (rangeData?.payment_method_totals ?? []).reduce((sum, p) => sum + p.amount, 0) || 1
  const RANGE_PIE_TOP_COUNT = 6
  const rangeServicePieData = (() => {
    const list = rangeData?.service_popularity ?? []
    const top = list.slice(0, RANGE_PIE_TOP_COUNT)
    const restCount = list.slice(RANGE_PIE_TOP_COUNT).reduce((sum, s) => sum + s.count, 0)
    return restCount > 0 ? [...top, { service_name: '기타', count: restCount }] : top
  })()
  const rangeServiceTotal = (rangeData?.service_popularity ?? []).reduce((sum, s) => sum + s.count, 0) || 1

  const handleGranularityChange = (g: DashboardGranularity) => {
    setGranularity(g)
    setRefDate(todayStr())
  }

  // 미래로는 못 넘어가게(오늘까지만) — 월별/연별도 날짜 하나를 고르지만 실제로 쓰는 건
  // 그 날짜의 월/연 부분뿐이라 같은 달력 하나로 세 탭 다 처리함
  const handleCalendarSelect = (date: string) => {
    setRefDate(date > todayStr() ? todayStr() : date)
    setCalendarModalOpen(false)
  }

  const calendarModalTitle = granularity === 'day' ? '날짜 선택' : granularity === 'month' ? '월 선택' : '연도 선택'

  // 연도 칩을 눌러서 겹쳐볼 연도를 자유롭게 추가/제거 — 최소 1개는 남겨둬야 그래프가 빔
  const toggleYear = (year: number) => {
    setSelectedYears((prev) => {
      if (prev.includes(year)) {
        return prev.length === 1 ? prev : prev.filter((y) => y !== year)
      }
      return [...prev, year].sort((a, b) => a - b)
    })
  }

  // 선택된 연도들의 월별 매출 + 방문 고객수를 월 기준으로 합쳐서 하나의 꺾은선 그래프
  // 데이터로 만듦(매출/고객수 둘 다 한 그래프, 이중 Y축) — 키 이름에 _매출/_고객수를 붙여서
  // 같은 연도라도 두 지표가 안 겹치게 함. x축엔 "월" 글자 없이 숫자만 둠 — 12개를 다
  // 보여주면(interval=0) 좁은 화면에서 "월"까지 붙었을 때 라벨끼리 겹쳐서 안 보이는 문제가
  // 있었음, 숫자만 쓰면 여유가 생김
  const yearChartData = Array.from({ length: 12 }, (_, i) => {
    const month = i + 1
    const point: Record<string, number | string> = { month }
    selectedYears.forEach((year, idx) => {
      const revenueTrend = yearSeriesResults[idx]?.data?.monthly_revenue_trend ?? []
      const visitedTrend = yearSeriesResults[idx]?.data?.monthly_visited_customer_trend ?? []
      point[`${year}년_매출`] = revenueTrend.find((p) => p.month === month)?.amount ?? 0
      point[`${year}년_고객수`] = visitedTrend.find((p) => p.month === month)?.count ?? 0
    })
    return point
  })

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>대시보드</h1>
          <p className={styles.subtitle}>매장 현황을 한눈에 확인합니다</p>
        </div>
        <div className={styles.headerControls}>
          {/* 일별 탭은 항상 오늘만 보여주면 돼서(날짜 이동 불필요) 네비 대신 고정 날짜 표시만 */}
          {granularity === 'day' ? (
            <div className={styles.dateChipStatic}>
              <MdCalendarToday size={14} />
              {formatRefDateLabel(refDate, granularity)}
            </div>
          ) : (
          <div className={styles.dateNav} ref={yearPickerRef}>
            <button
              className={styles.dateNavBtn}
              onClick={() => setRefDate((d) => shiftRefDate(d, granularity, -1))}
            >
              <MdChevronLeft size={18} />
            </button>
            <button
              className={styles.dateChip}
              onClick={() => {
                if (granularity === 'year') setYearPickerOpen((v) => !v)
                else if (granularity === 'month') {
                  setMonthPickerYear(Number(refDate.slice(0, 4)))
                  setMonthPickerOpen((v) => !v)
                } else setCalendarModalOpen(true)
              }}
            >
              <MdCalendarToday size={14} />
              {formatRefDateLabel(refDate, granularity)}
            </button>
            <button
              className={styles.dateNavBtn}
              onClick={() => setRefDate((d) => shiftRefDate(d, granularity, 1))}
              disabled={isNextDisabled(refDate, granularity)}
            >
              <MdChevronRight size={18} />
            </button>

            {/* 연별 탭은 날짜(일 단위) 전체 달력이 필요 없어서, 연도만 고르는 간단한 드롭다운으로 대체 */}
            {granularity === 'year' && yearPickerOpen && (
              <div className={styles.yearPickerDropdown}>
                {SELECTABLE_YEARS.map((year) => (
                  <button
                    key={year}
                    className={`${styles.yearPickerItem} ${Number(refDate.slice(0, 4)) === year ? styles.yearPickerItemActive : ''}`}
                    onClick={() => {
                      setRefDate(`${year}-01-01`)
                      setYearPickerOpen(false)
                    }}
                  >
                    {year}년
                  </button>
                ))}
              </div>
            )}

            {/* 월별 탭도 같은 이유로 일 단위 달력 대신 연도+월만 고르는 드롭다운 */}
            {granularity === 'month' && monthPickerOpen && (
              <div className={styles.monthPickerDropdown}>
                <div className={styles.monthPickerYearRow}>
                  <button
                    className={styles.dateNavBtn}
                    onClick={() => setMonthPickerYear((y) => y - 1)}
                    disabled={monthPickerYear <= CURRENT_YEAR - 4}
                  >
                    <MdChevronLeft size={16} />
                  </button>
                  <span>{monthPickerYear}년</span>
                  <button
                    className={styles.dateNavBtn}
                    onClick={() => setMonthPickerYear((y) => y + 1)}
                    disabled={monthPickerYear >= Number(todayStr().slice(0, 4))}
                  >
                    <MdChevronRight size={16} />
                  </button>
                </div>
                <div className={styles.monthPickerGrid}>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
                    const ym = `${monthPickerYear}-${String(m).padStart(2, '0')}`
                    const disabled = ym > todayStr().slice(0, 7)
                    return (
                      <button
                        key={m}
                        className={`${styles.yearPickerItem} ${refDate.slice(0, 7) === ym ? styles.yearPickerItemActive : ''}`}
                        disabled={disabled}
                        onClick={() => {
                          setRefDate(`${ym}-01`)
                          setMonthPickerOpen(false)
                        }}
                      >
                        {m}월
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
          )}
          <div className={styles.granularitySelector}>
            {GRANULARITY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                className={`${styles.granularityBtn} ${granularity === opt.value ? styles.granularityBtnActive : ''}`}
                onClick={() => handleGranularityChange(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ─── 요약 카드 (일별 탭 — 항상 실제 오늘/이번달 기준) ───────────── */}
      {/* ─── 요약 카드 (연별 탭 — 그 해 기준) ───────────── */}
      {granularity === 'year' && (
      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon} style={{ background: '#eef2ff' }}>
            <MdCalendarToday size={20} style={{ color: '#6366f1' }} />
          </div>
          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>{refDate.slice(0, 4)}년 총 예약</span>
            <span className={styles.summaryValue}>{data.year_booking_count ?? 0}건</span>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon} style={{ background: '#ecfeff' }}>
            <MdChatBubbleOutline size={20} style={{ color: '#0891b2' }} />
          </div>
          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>{refDate.slice(0, 4)}년 총 상담</span>
            <span className={styles.summaryValue}>{data.year_consultation_count ?? 0}건</span>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon} style={{ background: '#f3f4f6' }}>
            <MdCancel size={20} style={{ color: '#9ca3af' }} />
          </div>
          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>{refDate.slice(0, 4)}년 취소</span>
            <span className={styles.summaryValue} style={{ color: '#9ca3af' }}>{data.year_cancelled_count ?? 0}건</span>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon} style={{ background: '#fef2f2' }}>
            <MdPersonOff size={20} style={{ color: '#ef4444' }} />
          </div>
          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>{refDate.slice(0, 4)}년 노쇼</span>
            <span className={styles.summaryValue} style={{ color: '#ef4444' }}>{data.year_noshow_count ?? 0}건</span>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon} style={{ background: '#eff6ff' }}>
            <MdGroups size={20} style={{ color: '#2563eb' }} />
          </div>
          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>{refDate.slice(0, 4)}년 방문 고객</span>
            <span className={styles.summaryValue}>{data.year_visited_customer_count ?? 0}명</span>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon} style={{ background: '#fdf4ff' }}>
            <MdPeople size={20} style={{ color: '#a855f7' }} />
          </div>
          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>{refDate.slice(0, 4)}년 신규 고객</span>
            <span className={styles.summaryValue}>{data.year_new_customer_count ?? 0}명</span>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon} style={{ background: '#f0fdf4' }}>
            <MdAttachMoney size={20} style={{ color: '#22c55e' }} />
          </div>
          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>{refDate.slice(0, 4)}년 매출</span>
            <div className={styles.tooltip}>
              <span className={styles.summaryValue}>{formatPrice(data.year_revenue ?? 0)}</span>
              <span className={styles.tooltipText}>{formatPriceFull(data.year_revenue ?? 0)}원</span>
            </div>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon} style={{ background: '#fef3c7' }}>
            <MdWarning size={20} style={{ color: '#d97706' }} />
          </div>
          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>누적 미수금</span>
            <span className={styles.summaryValue} style={{ color: '#d97706' }}>
              {formatPrice(data.total_unpaid_amount)}
            </span>
          </div>
          <div className={styles.summarySubLabel}>{data.unpaid_customer_count}건</div>
        </div>
      </div>
      )}

      {/* ─── 일별 탭 ──────────────────────────────── */}
      {granularity === 'day' && (
        <>
          <div className={styles.progressWrap}>
            <div className={styles.progressHeader}>
              <span className={styles.progressLabel}>하루 진행률</span>
              <span className={styles.progressPercent}>{data.daily_progress_percent ?? 0}%</span>
            </div>
            <div className={`${styles.progressScene} ${theme === 'dark' ? styles.progressSceneDark : ''}`}>
              <LiveClock />
              {theme === 'dark' ? (
                <>
                  {PROGRESS_STARS.map((s, i) => (
                    <span
                      key={i}
                      className={styles.progressStar}
                      style={{ top: s.top, left: s.left, animationDelay: `${s.delay}s` }}
                    />
                  ))}
                  <MdNightlightRound size={24} className={styles.progressMoon} />
                </>
              ) : (
                <>
                  <MdWbSunny size={28} className={styles.progressSun} />
                  <MdCloud size={24} className={styles.progressCloud1} />
                  <MdCloud size={17} className={styles.progressCloud2} />
                </>
              )}
              <GiIsland size={20} className={styles.progressIsland} />
              <div className={styles.progressBoat} style={{ left: `${data.daily_progress_percent ?? 0}%` }}>
                <GiSailboat size={24} />
              </div>
              <div className={styles.progressBar} />
            </div>
          </div>

          <div className={styles.dayBoardSection}>
          <span className={styles.sectionTitle}>예약</span>
          <div className={styles.statsGrid}>
            {DAY_STATUS_COLUMNS.map((col) => {
              const bookings = dayBookings
                .filter((b) => b.status === col.key)
                .sort((a, b) => a.start_time.localeCompare(b.start_time))
              return (
                <div key={col.key} className={styles.statCard}>
                  <div className={styles.statCardHeader}>
                    <span className={styles.statLabel}>{col.label}</span>
                    <span className={styles.statValue} style={{ color: statusColor[col.key] }}>{bookings.length}건</span>
                  </div>
                  <div className={styles.statCardList}>
                    {bookings.length === 0 ? (
                      <p className={styles.statCardEmpty}>없음</p>
                    ) : (
                      bookings.map((b) => (
                        <div
                          key={b.booking_id}
                          className={`${styles.statCardItem} ${styles.statCardItemClickable}`}
                          onClick={() => {
                            setEditingBookingId(b.booking_id)
                            setActionModalOpen(true)
                          }}
                        >
                          <StaffAvatar name={b.staff_name} pictureUrl={b.staff_picture_url} />
                          <div className={styles.statCardItemInfo}>
                            <span className={styles.statCardName}>{b.staff_name || '미배정'}</span>
                            <span className={styles.statCardMeta}>{b.start_time} · {b.customer_name} · {b.service_name}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )
            })}
          </div>
          </div>

          <div className={styles.dayBoardSection}>
          <span className={styles.sectionTitle}>상담</span>
          <div className={styles.statsGrid}>
            {DAY_CONSULTATION_COLUMNS.map((col) => {
              const consultations = dayConsultations
                .filter((c) => c.status === col.key)
                .sort((a, b) => a.start_time.localeCompare(b.start_time))
              return (
                <div key={`consultation-${col.key}`} className={styles.statCard}>
                  <div className={styles.statCardHeader}>
                    <span className={styles.statLabel}>{col.label}</span>
                    <span className={styles.statValue} style={{ color: consultationStatusColor[col.key] }}>{consultations.length}건</span>
                  </div>
                  <div className={styles.statCardList}>
                    {consultations.length === 0 ? (
                      <p className={styles.statCardEmpty}>없음</p>
                    ) : (
                      consultations.map((c) => (
                        <div
                          key={c.consultation_id}
                          className={`${styles.statCardItem} ${styles.statCardItemClickable}`}
                          onClick={() => {
                            setEditingConsultationId(c.consultation_id)
                            setConsultationActionModalOpen(true)
                          }}
                        >
                          <StaffAvatar name={c.staff_name} pictureUrl={c.staff_picture_url} />
                          <div className={styles.statCardItemInfo}>
                            <span className={styles.statCardName}>{c.staff_name || '미배정'}</span>
                            <span className={styles.statCardMeta}>{c.start_time} · {c.customer_name}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )
            })}
            {(() => {
              // 상담에서 "예약 잡기"로 만들어진 예약(consultation_id 있음)만 상태 무관하게 모아서
              // 보여줌 — 다른 컬럼들과 달리 상태가 아니라 "출처"로 나누는 별도 축이라 상담 섹션
              // 맨 끝에 하나만 추가함
              const linkedBookings = dayBookings
                .filter((b) => !!b.consultation_id)
                .sort((a, b) => a.start_time.localeCompare(b.start_time))
              return (
                <div className={styles.statCard}>
                  <div className={styles.statCardHeader}>
                    <span className={styles.statLabel}>상담→예약 연결</span>
                    <span className={styles.statValue} style={{ color: consultationStatusColor.confirmed }}>{linkedBookings.length}건</span>
                  </div>
                  <div className={styles.statCardList}>
                    {linkedBookings.length === 0 ? (
                      <p className={styles.statCardEmpty}>없음</p>
                    ) : (
                      linkedBookings.map((b) => (
                        <div
                          key={b.booking_id}
                          className={`${styles.statCardItem} ${styles.statCardItemClickable}`}
                          onClick={() => {
                            setEditingBookingId(b.booking_id)
                            setActionModalOpen(true)
                          }}
                        >
                          <StaffAvatar name={b.staff_name} pictureUrl={b.staff_picture_url} />
                          <div className={styles.statCardItemInfo}>
                            <span className={styles.statCardName}>{b.staff_name || '미배정'}</span>
                            <span className={styles.statCardMeta}>{b.start_time} · {b.customer_name} · {b.service_name}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )
            })()}
          </div>
          </div>
        </>
      )}

      {/* ─── 연별 탭 ──────────────────────────────── */}
      {granularity === 'year' && (
        <>
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <span className={styles.cardTitle}>월별 매출 · 방문 고객수</span>
            </div>
            <div className={styles.yearChipRow}>
              {SELECTABLE_YEARS.map((year) => {
                const selectedIndex = selectedYears.indexOf(year)
                const isSelected = selectedIndex !== -1
                return (
                  <button
                    key={year}
                    className={`${styles.yearChip} ${isSelected ? styles.yearChipActive : ''}`}
                    style={isSelected ? { borderColor: YEAR_COLORS[selectedIndex % YEAR_COLORS.length] } : undefined}
                    onClick={() => toggleYear(year)}
                  >
                    <span
                      className={styles.yearChipDot}
                      style={{
                        background: isSelected ? YEAR_COLORS[selectedIndex % YEAR_COLORS.length] : 'var(--color-border)',
                      }}
                    />
                    {year}년
                  </button>
                )
              })}
            </div>
            {/* 매출/고객수 중 어느 선을 그래프에 표시할지 — 실선=매출, 점선=고객수(색은 연도별로 동일) */}
            <div className={styles.metricToggleRow}>
              <button
                className={`${styles.metricToggle} ${showRevenue ? styles.metricToggleActive : ''}`}
                onClick={() => setShowRevenue((v) => !v)}
              >
                <span className={styles.metricToggleLineSolid} />
                매출
              </button>
              <button
                className={`${styles.metricToggle} ${showVisited ? styles.metricToggleActive : ''}`}
                onClick={() => setShowVisited((v) => !v)}
              >
                <span className={styles.metricToggleLineDashed} />
                방문 고객수
              </button>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={yearChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                <XAxis
                  dataKey="month"
                  interval={0}
                  tickFormatter={(v: number) => (isMobile ? `${v}` : `${v}월`)}
                  tick={{ fontSize: 12, fill: 'var(--color-text-secondary)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="revenue"
                  tickFormatter={(v: number) => formatPrice(v)}
                  tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
                  axisLine={false}
                  tickLine={false}
                  width={50}
                />
                <YAxis
                  yAxisId="visited"
                  orientation="right"
                  tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
                  axisLine={false}
                  tickLine={false}
                  width={36}
                  allowDecimals={false}
                />
                <Tooltip
                  formatter={(value, name) => [
                    typeof name === 'string' && name.endsWith('_고객수')
                      ? `${value}명`
                      : `₩${(value as number).toLocaleString()}`,
                    typeof name === 'string' ? name.replace('_매출', ' 매출').replace('_고객수', ' 고객수') : name,
                  ]}
                  labelFormatter={(label) => `${label}월`}
                  contentStyle={chartTooltipStyle}
                />
                {showRevenue && selectedYears.map((year, idx) => (
                  <Line
                    key={`${year}-revenue`}
                    yAxisId="revenue"
                    type="monotone"
                    dataKey={`${year}년_매출`}
                    stroke={YEAR_COLORS[idx % YEAR_COLORS.length]}
                    strokeWidth={2}
                    dot={false}
                  />
                ))}
                {showVisited && selectedYears.map((year, idx) => (
                  <Line
                    key={`${year}-visited`}
                    yAxisId="visited"
                    type="monotone"
                    dataKey={`${year}년_고객수`}
                    stroke={YEAR_COLORS[idx % YEAR_COLORS.length]}
                    strokeWidth={2}
                    strokeDasharray="4 2"
                    dot={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className={`${styles.rangeMainGrid} ${styles.rangeMainGrid3}`}>
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>결제수단별 매출</span>
                <span className={styles.cardSub}>{refDate.slice(0, 4)}년</span>
              </div>
              {(data.year_payment_method_totals ?? []).length === 0 ? (
                <p className={styles.empty}>이 해 매출 기록이 없어요</p>
              ) : (
                <div className={styles.pieWrap}>
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie data={data.year_payment_method_totals ?? []} cx="50%" cy="50%" outerRadius={80} dataKey="amount">
                        {(data.year_payment_method_totals ?? []).map((entry) => (
                          <Cell key={entry.method} fill={PAYMENT_METHOD_COLORS[entry.method] ?? '#6366f1'} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => [formatPriceFull(value as number), '']} contentStyle={chartTooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className={styles.pieLegend}>
                    {(data.year_payment_method_totals ?? []).map((p) => (
                      <div key={p.method} className={styles.legendItem}>
                        <span className={styles.legendDot} style={{ background: PAYMENT_METHOD_COLORS[p.method] ?? '#6366f1' }} />
                        <span className={styles.legendName}>{PAYMENT_METHOD_LABELS[p.method] ?? p.method}</span>
                        <span className={styles.legendValue}>{Math.round((p.amount / paymentMethodTotal) * 100)}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>시술 서비스 비율</span>
                <span className={styles.cardSub}>{refDate.slice(0, 4)}년</span>
              </div>
              {servicePieData.length === 0 ? (
                <p className={styles.empty}>이 해 시술 기록이 없어요</p>
              ) : (
                <div className={styles.pieWrap}>
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie
                        data={servicePieData}
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        dataKey="count"
                      >
                        {servicePieData.map((entry, index) => (
                          <Cell
                            key={entry.service_name}
                            fill={entry.service_name === '기타' ? '#9ca3af' : YEAR_SERVICE_COLORS[index % YEAR_SERVICE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => [`${value}건`, '']} contentStyle={chartTooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className={styles.pieLegend}>
                    {servicePieData.map((s, i) => (
                      <div key={s.service_name} className={styles.legendItem}>
                        <span
                          className={styles.legendDot}
                          style={{ background: s.service_name === '기타' ? '#9ca3af' : YEAR_SERVICE_COLORS[i % YEAR_SERVICE_COLORS.length] }}
                        />
                        <span className={styles.legendName}>{s.service_name}</span>
                        <span className={styles.legendValue}>{Math.round((s.count / serviceTotal) * 100)}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className={`${styles.card} ${styles.bottomCard}`}>
              <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>누적 미수금 고객</span>
                <span className={styles.cardSub} style={{ color: '#d97706' }}>
                  총 {formatPrice(data.total_unpaid_amount)}
                </span>
              </div>
              <div className={styles.cardScrollArea}>
                {data.unpaid_customers.length === 0 ? (
                  <p className={styles.empty}>미수금이 없습니다</p>
                ) : (
                  <div className={styles.unpaidList}>
                    {data.unpaid_customers.map((c) => (
                      <div key={c.customer_id} className={styles.unpaidItem}>
                        <div className={styles.unpaidAvatar}>{c.name[0]}</div>
                        <div className={styles.unpaidInfo}>
                          <span className={styles.unpaidName}>{c.name}</span>
                          <span className={styles.unpaidCount}>{c.unpaid_count}건</span>
                        </div>
                        <span className={styles.unpaidAmount}>{formatPrice(c.unpaid_amount)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}


      {/* ─── 기간 조회(달력 범위 선택 + 집계 표) — 월별 탭에서만 표시(일별/연별은 각자 탭 안에
      이미 기간 단위 보기가 있어서 애드혹 범위 조회까지는 필요 없다고 판단) ─── */}
      {granularity === 'month' && (
      <div className={styles.rangeSection}>
        <div className={styles.rangeHeader}>
          <span className={styles.sectionTitle}>기간 조회</span>
          <button
            className={styles.rangeResetBtn}
            onClick={() => {
              const [monthFrom, monthTo] = getMonthRangeFromYM(today.getFullYear(), today.getMonth())
              setRangeStart(monthFrom)
              setRangeEnd(monthTo)
              setRangeSelecting(false)
              setRangeCalendarMonth({ year: today.getFullYear(), month: today.getMonth() })
            }}
          >
            이번 달로
          </button>
        </div>
        <div className={styles.rangeGrid}>
          <div>
            <Calendar
              key={`${rangeCalendarMonth.year}-${rangeCalendarMonth.month}`}
              events={rangeCalendarEvents}
              rangeStart={rangeStart}
              rangeEnd={rangeEnd}
              onDateClick={handleRangeDateClick}
              onMonthChange={(year, month) => setRangeCalendarMonth({ year, month })}
              initialYear={rangeCalendarMonth.year}
              initialMonth={rangeCalendarMonth.month}
              maxYear={new Date().getFullYear()}
            />
            <p className={styles.rangeHint}>
              {rangeStart === rangeEnd
                ? `${rangeStart} (다른 날짜를 누르면 범위로 넓어져요)`
                : `${rangeStart} ~ ${rangeEnd}`}
            </p>
          </div>

          {rangeLoading || !rangeData ? (
            <div className={styles.card}>
              <Spinner />
            </div>
          ) : (
            // 범위를 바꿔서 새 데이터를 다시 받는 동안에도(rangeFetching) 화면을 통째로 비우지
            // 않고 이전 범위 내용을 그대로 둔 채 살짝 흐리게만 해서, 전체가 사라졌다 다시 채워지는
            // 어색한 깜빡임 없이 자리 그대로 로딩을 표시함(placeholderData로 이전 데이터 유지)
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%', opacity: rangeFetching ? 0.6 : 1, transition: 'opacity 0.15s' }}>
              <div className={styles.rangeSummaryGrid}>
                <div className={styles.summaryCard}>
                  <div className={styles.summaryIcon} style={{ background: '#eef2ff' }}>
                    <MdCalendarToday size={20} style={{ color: '#6366f1' }} />
                  </div>
                  <div className={styles.summaryInfo}>
                    <span className={styles.summaryLabel}>총 예약</span>
                    <span className={styles.summaryValue}>{rangeData.booking_count}건</span>
                  </div>
                </div>

                <div className={styles.summaryCard}>
                  <div className={styles.summaryIcon} style={{ background: '#ecfeff' }}>
                    <MdChatBubbleOutline size={20} style={{ color: '#0891b2' }} />
                  </div>
                  <div className={styles.summaryInfo}>
                    <span className={styles.summaryLabel}>총 상담</span>
                    <span className={styles.summaryValue}>{rangeData.consultation_count}건</span>
                  </div>
                </div>

                <div className={styles.summaryCard}>
                  <div className={styles.summaryIcon} style={{ background: '#f3f4f6' }}>
                    <MdCancel size={20} style={{ color: '#9ca3af' }} />
                  </div>
                  <div className={styles.summaryInfo}>
                    <span className={styles.summaryLabel}>취소</span>
                    <span className={styles.summaryValue} style={{ color: '#9ca3af' }}>{rangeData.cancelled_count}건</span>
                  </div>
                </div>

                <div className={styles.summaryCard}>
                  <div className={styles.summaryIcon} style={{ background: '#fef2f2' }}>
                    <MdPersonOff size={20} style={{ color: '#ef4444' }} />
                  </div>
                  <div className={styles.summaryInfo}>
                    <span className={styles.summaryLabel}>노쇼</span>
                    <span className={styles.summaryValue} style={{ color: '#ef4444' }}>{rangeData.noshow_count}건</span>
                  </div>
                </div>

                <div className={styles.summaryCard}>
                  <div className={styles.summaryIcon} style={{ background: '#eff6ff' }}>
                    <MdGroups size={20} style={{ color: '#2563eb' }} />
                  </div>
                  <div className={styles.summaryInfo}>
                    <span className={styles.summaryLabel}>방문 고객</span>
                    <span className={styles.summaryValue}>{rangeData.visited_customer_count}명</span>
                  </div>
                </div>

                <div className={styles.summaryCard}>
                  <div className={styles.summaryIcon} style={{ background: '#fdf4ff' }}>
                    <MdPeople size={20} style={{ color: '#a855f7' }} />
                  </div>
                  <div className={styles.summaryInfo}>
                    <span className={styles.summaryLabel}>신규 고객</span>
                    <span className={styles.summaryValue}>{rangeData.new_customer_count}명</span>
                  </div>
                </div>

                <div className={styles.summaryCard}>
                  <div className={styles.summaryIcon} style={{ background: '#f0fdf4' }}>
                    <MdAttachMoney size={20} style={{ color: '#22c55e' }} />
                  </div>
                  <div className={styles.summaryInfo}>
                    <span className={styles.summaryLabel}>매출</span>
                    <div className={styles.tooltip}>
                      <span className={styles.summaryValue}>{formatPrice(rangeData.revenue)}</span>
                      <span className={styles.tooltipText}>{formatPriceFull(rangeData.revenue)}원</span>
                    </div>
                  </div>
                </div>

                <div className={styles.summaryCard}>
                  <div className={styles.summaryIcon} style={{ background: '#fef3c7' }}>
                    <MdWarning size={20} style={{ color: '#d97706' }} />
                  </div>
                  <div className={styles.summaryInfo}>
                    <span className={styles.summaryLabel}>미수금</span>
                    <div className={styles.tooltip}>
                      <span className={styles.summaryValue} style={{ color: '#d97706' }}>{formatPrice(rangeData.unpaid_amount)}</span>
                      <span className={styles.tooltipText}>{formatPriceFull(rangeData.unpaid_amount)}원</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 요약카드는 고정 높이로 두고, 남는 세로 공간은 여기 두 카드가 채우게 해서 빈
              상태일 때도 달력과 바닥선이 맞게 함 */}
              <div className={styles.rangeMainGrid} style={{ flex: 1 }}>
                <div className={styles.card}>
                  <div className={styles.cardHeader}>
                    <span className={styles.cardTitle}>결제수단별 매출</span>
                  </div>
                  {rangeData.payment_method_totals.length === 0 ? (
                    <p className={styles.empty}>이 기간 매출 기록이 없어요</p>
                  ) : (
                    <div className={styles.pieWrap}>
                      <ResponsiveContainer width="100%" height={180}>
                        <PieChart>
                          <Pie data={rangeData.payment_method_totals} cx="50%" cy="50%" outerRadius={80} dataKey="amount">
                            {rangeData.payment_method_totals.map((entry) => (
                              <Cell key={entry.method} fill={PAYMENT_METHOD_COLORS[entry.method] ?? '#6366f1'} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(value) => [formatPriceFull(value as number), '']} contentStyle={chartTooltipStyle} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className={styles.pieLegend}>
                        {rangeData.payment_method_totals.map((p) => (
                          <div key={p.method} className={styles.legendItem}>
                            <span className={styles.legendDot} style={{ background: PAYMENT_METHOD_COLORS[p.method] ?? '#6366f1' }} />
                            <span className={styles.legendName}>{PAYMENT_METHOD_LABELS[p.method] ?? p.method}</span>
                            <span className={styles.legendValue}>{Math.round((p.amount / rangePaymentMethodTotal) * 100)}%</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className={styles.card}>
                  <div className={styles.cardHeader}>
                    <span className={styles.cardTitle}>시술 서비스 비율</span>
                  </div>
                  {rangeServicePieData.length === 0 ? (
                    <p className={styles.empty}>이 기간 시술 기록이 없어요</p>
                  ) : (
                    <div className={styles.pieWrap}>
                      <ResponsiveContainer width="100%" height={180}>
                        <PieChart>
                          <Pie data={rangeServicePieData} cx="50%" cy="50%" outerRadius={80} dataKey="count">
                            {rangeServicePieData.map((entry, index) => (
                              <Cell
                                key={entry.service_name}
                                fill={entry.service_name === '기타' ? '#9ca3af' : YEAR_SERVICE_COLORS[index % YEAR_SERVICE_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip formatter={(value) => [`${value}건`, '']} contentStyle={chartTooltipStyle} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className={styles.pieLegend}>
                        {rangeServicePieData.map((s, i) => (
                          <div key={s.service_name} className={styles.legendItem}>
                            <span
                              className={styles.legendDot}
                              style={{ background: s.service_name === '기타' ? '#9ca3af' : YEAR_SERVICE_COLORS[i % YEAR_SERVICE_COLORS.length] }}
                            />
                            <span className={styles.legendName}>{s.service_name}</span>
                            <span className={styles.legendValue}>{Math.round((s.count / rangeServiceTotal) * 100)}%</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      )}

      <CalendarModal
        isOpen={calendarModalOpen}
        onClose={() => setCalendarModalOpen(false)}
        onDateSelect={handleCalendarSelect}
        selectedDate={refDate}
        title={calendarModalTitle}
        maxYear={new Date().getFullYear()}
        initialYear={Number(refDate.split('-')[0])}
        initialMonth={Number(refDate.split('-')[1]) - 1}
      />

      {/* 일별 탭 상태별 보드 카드를 눌렀을 때 뜨는 모달 — BookingsPage.tsx와 같은 모달들을
      재사용(생성/그룹 수정은 대시보드에선 필요 없어 수정 전용으로만 연결) */}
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

      <BookingFormModal
        isOpen={formModalOpen}
        onClose={() => {
          setFormModalOpen(false)
          setEditingBookingId(null)
        }}
        booking={editingBooking}
        onSave={() => {}}
        onSaveGroup={() => {}}
        onUpdate={handleUpdateBooking}
        onUpdateDone={handleUpdateDone}
        onDelete={handleDelete}
      />

      <PaymentModal
        isOpen={paymentModalOpen}
        onClose={() => {
          setPaymentModalOpen(false)
          setEditingBookingId(null)
        }}
        bookings={editingBooking ? [editingBooking] : []}
        onConfirm={handlePaymentConfirm}
        onSaveMemo={handleSaveMemo}
      />

      <TreatmentHistoryModal
        isOpen={photosModalOpen}
        onClose={() => {
          setPhotosModalOpen(false)
          setEditingBookingId(null)
        }}
        date={editingBooking?.date ?? ''}
        bookings={editingBooking ? [editingBooking] : []}
        customerId={editingBooking?.customer_id ?? ''}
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
          // 상담→예약 전환(예약 잡기)은 BookingsPage.tsx의 전체 플로우 안에서만 지원 —
          // 대시보드 빠른보기에선 범위 밖이라 모달만 닫음
          setConsultationActionModalOpen(false)
          setEditingConsultationId(null)
        }}
      />

      <ConsultationFormModal
        isOpen={consultationFormModalOpen}
        onClose={() => {
          setConsultationFormModalOpen(false)
          setEditingConsultationId(null)
        }}
        consultation={editingConsultation}
        onSave={() => {}}
        onUpdate={handleConsultationUpdate}
        onDelete={handleConsultationDelete}
      />
    </div>
  )
}
