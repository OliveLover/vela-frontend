import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MdAdd, MdClose, MdSearch } from 'react-icons/md'
import Modal from '../../../components/ui/modal/Modal.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import SearchSelectField from '../../../components/ui/searchSelect/SearchSelectField.tsx'
import DeleteConfirmInput from '../../../components/ui/deleteConfirmInput/DeleteConfirmInput.tsx'
import {
  useBlacklistCustomer,
  useCreateCustomer,
  useCustomers,
  useUpdateCustomer,
} from '../../../features/customers/api/useCustomers.ts'
import type { CustomerInput } from '../../../features/customers/types.ts'
import CustomerFormModal from '../customers/CustomerFormModal.tsx'
import { useServices } from '../../../features/services/api/useServices.ts'
import { useCustomerMemberships } from '../../../features/memberships/api/useMemberships.ts'
import { useCustomerSubscriptions } from '../../../features/subscriptions/api/useSubscriptions.ts'
import { useBookableStaff } from '../../../features/staff/api/useStaff.ts'
import { useUpdateBookingGroupNote } from '../../../features/bookings/api/useBookingGroups.ts'
import type { Booking, BookingFormData, BookingStatus, CreateBookingGroupInput } from '../../../features/bookings/types.ts'
import { OPERATING_END_HOUR, OPERATING_START_HOUR, statusLabel } from '../../../features/bookings/constants.ts'
import { addMinutesToTime, parseTimeMinutes, toHHMM } from '../../../features/bookings/timeUtils.ts'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import { formatPhoneNumber } from '../../../utils/format.ts'
import styles from './BookingFormModal.module.css'

const GENDER_SHORT: Record<string, { label: string; variant: 'info' | 'danger' }> = {
  MALE: { label: '남', variant: 'info' },
  FEMALE: { label: '여', variant: 'danger' },
}

const STATUS_VARIANT: Record<BookingStatus, 'success' | 'danger' | 'warning' | 'info' | 'neutral' | 'teal'> = {
  confirmed: 'info',
  in_progress: 'teal',
  paid: 'success',
  unpaid: 'warning',
  cancelled: 'neutral',
  noshow: 'danger',
  refunded: 'danger',
}

function toShortDate(date?: string) {
  if (!date) return ''
  return new Date(date).toLocaleDateString('ko-KR')
}

// 날짜/시간/상태 등 필드 유효성 검사 — 전환(서비스 바꾸기) 직전과 최종 저장 양쪽에서 재사용
function validateEditForm(form: BookingFormData): Partial<Record<keyof BookingFormData, string>> {
  const newErrors: Partial<Record<keyof BookingFormData, string>> = {}
  if (!form.customer_name.trim()) newErrors.customer_name = '고객명을 입력해 주세요'
  if (!form.start_time) newErrors.start_time = '시작 시간을 입력해 주세요'
  if (!form.end_time) newErrors.end_time = '종료 시간을 입력해 주세요'
  // 하루 타임라인이 이 범위만 그려서, 범위 밖 시간으로 예약하면 화면에서 안 보이게 됨
  if (
    form.start_time &&
    form.end_time &&
    (parseTimeMinutes(form.start_time) < OPERATING_START_HOUR * 60 ||
      parseTimeMinutes(form.end_time) > OPERATING_END_HOUR * 60)
  ) {
    const rangeMsg = '예약 가능 시간(오전 8:00 ~ 오후 11:00) 안에서 선택해 주세요'
    newErrors.start_time = rangeMsg
    newErrors.end_time = rangeMsg
  }
  return newErrors
}

// 지금 폼이 이 예약의 원래 저장된 값과 똑같은지 — "수정됨" 표시와 자동 저장 대상 판단에 씀
function formEqualsBooking(data: BookingFormData, b: Booking): boolean {
  return (
    data.date === b.date &&
    data.start_time === toHHMM(b.start_time) &&
    data.end_time === toHHMM(b.end_time) &&
    data.customer_name === b.customer_name &&
    data.customer_id === b.customer_id &&
    data.service_id === b.service_id &&
    data.staff_id === b.staff_id &&
    data.status === b.status &&
    data.note === b.note &&
    data.total_amount === b.total_amount
  )
}

// 새 예약 생성 중(아직 저장 안 한) 서비스 한 줄 — 담당자/메모는 서비스마다 따로 가짐
interface VisitRow {
  serviceId: string
  serviceName: string
  price: number
  durationMinutes: number
  staffId?: string
  staffName?: string
  startTime: string
  note: string
}

interface BookingFormModalProps {
  isOpen: boolean
  onClose: () => void
  booking: Booking | null
  defaultDate?: string
  // 생성(create) 모드 전용 — 서비스 1개로 저장하면 기존 단건 생성을, 2개 이상이면 그룹 생성을 호출함
  onSave: (data: BookingFormData) => void
  onSaveGroup: (data: CreateBookingGroupInput) => void
  // 수정(edit) 모드 전용 — 어떤 예약(bookingId)을 바꾸는지 명시적으로 넘김. 같은 방문의 여러
  // 서비스를 전환해 가며 고친 뒤 '저장'을 한 번만 눌러도 전부 반영되도록, 바뀐 예약마다 이
  // 콜백을 호출하고(아래 editsByBookingId 참고) 전부 끝나면 onUpdateDone을 한 번 호출함
  onUpdate: (bookingId: string, data: BookingFormData) => void
  onUpdateDone: () => void
  onDelete: (id: string) => void
  // booking이 그룹(한 방문·여러 서비스)에 속해 있을 때만 전달됨 — booking 자신은 제외한 나머지
  // 같은 방문 서비스들. 목록에서 한 줄을 누르면 onSelectBooking으로 그 예약을 보여달라고 요청함
  // (실제 전환은 부모가 editingBookingId를 바꿔서 booking prop 자체가 바뀌는 방식 — 이 컴포넌트는
  // 새 로딩 로직이 필요 없음, 기존 useEffect가 알아서 처리)
  groupSiblings?: Booking[]
  onSelectBooking?: (bookingId: string) => void
  // 그룹 전체(이 booking + groupSiblings 전부)를 한 번에 삭제
  onDeleteGroup?: (bookingIds: string[]) => void
  // 상담상세에서 "예약 잡기"로 열었을 때만 전달됨(2026-10-11) — 생성 모드에서 고객을 미리 채움
  prefillCustomer?: { customer_id: string; customer_name: string }
  // 타임라인 빈 칸을 클릭해서 열었을 때만 전달됨(2026-11-14) — 생성 모드에서 시작시간을 미리 채움
  defaultStartTime?: string
}

const defaultForm: BookingFormData = {
  date: new Date().toISOString().split('T')[0],
  start_time: '10:00',
  end_time: '11:00',
  customer_name: '',
  customer_id: undefined,
  service_name: '',
  service_id: undefined,
  staff_name: '',
  staff_id: undefined,
  status: 'confirmed',
  note: '',
  total_amount: 0,
}

export default function BookingFormModal({
  isOpen,
  onClose,
  booking,
  defaultDate,
  onSave,
  onSaveGroup,
  onUpdate,
  onUpdateDone,
  onDelete,
  groupSiblings,
  onSelectBooking,
  onDeleteGroup,
  prefillCustomer,
  defaultStartTime,
}: BookingFormModalProps) {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const shopId = (user ? getActiveShop(user)?.shop_id : undefined) ?? ''
  const canManage = user ? getActiveShop(user)?.role !== 'STAFF' : false

  const { data: staffList = [] } = useBookableStaff(userId)
  const { data: serviceList = [] } = useServices(userId)
  const { data: customerList = [] } = useCustomers(userId)
  const createCustomerMut = useCreateCustomer(userId)
  const updateCustomerMut = useUpdateCustomer(userId)
  const blacklistCustomerMut = useBlacklistCustomer(userId)
  const updateGroupNoteMut = useUpdateBookingGroupNote(shopId)

  const activeStaff = useMemo(
    () => staffList.filter((s) => s.is_active),
    [staffList]
  )
  const activeServices = useMemo(
    () => serviceList.filter((s) => s.is_active),
    [serviceList]
  )

  const [form, setForm] = useState<BookingFormData>(defaultForm)

  // 선택된 고객이 들고 있는, 아직 안 만료되고 잔여 횟수가 남은 횟수형 회원권/구독 항목에 연결된
  // 서비스는 매장에서 더는 안 팔더라도(비활성/삭제) 그 고객 한정으로 계속 예약을 잡아 소진할 수 있어야 함
  const { data: customerMemberships = [] } = useCustomerMemberships(form.customer_id)
  const { data: customerSubscriptions = [] } = useCustomerSubscriptions(form.customer_id)
  const redeemableLegacyServices = useMemo(() => {
    const ids = new Set<string>()
    customerMemberships
      .filter((m) => m.type === 'COUNT' && !m.is_expired && !m.is_refunded && (m.remaining_count ?? 0) > 0)
      .forEach((m) => { if (m.service_id) ids.add(m.service_id) })
    customerSubscriptions
      .filter((s) => !s.is_expired && !s.is_refunded)
      .forEach((s) => {
        s.items
          .filter((item) => item.type === 'COUNT' && (item.remaining_count ?? 0) > 0 && item.service_id)
          .forEach((item) => ids.add(item.service_id as string))
      })
    return serviceList.filter((s) => !s.is_active && ids.has(s.service_id))
  }, [customerMemberships, customerSubscriptions, serviceList])

  // 예약에서 실제로 고를 수 있는 서비스 전체(가격/소요시간 조회용) — 활성 서비스 + 위 예외
  const bookableServices = useMemo(
    () => [...activeServices, ...redeemableLegacyServices],
    [activeServices, redeemableLegacyServices]
  )
  // 드롭다운 표시용: 위와 같은 목록이지만 예외로 끼워 넣은 것만 "종료됨" 라벨을 붙임
  const serviceOptions = useMemo(
    () => [
      ...activeServices.map((s) => ({ id: s.service_id, name: s.name })),
      ...redeemableLegacyServices.map((s) => ({ id: s.service_id, name: `${s.name} (종료됨 · 보유 중인 회원권/구독 전용)` })),
    ],
    [activeServices, redeemableLegacyServices]
  )
  // 같은 방문의 다른 서비스로 전환하면서 아직 '저장'을 안 누른 변경사항을 예약 id별로 보관 —
  // 전환해도 잃어버리지 않고, '저장'을 누르면 여기 쌓인 것 전부 + 지금 보이는 것까지 한 번에 반영
  const [editsByBookingId, setEditsByBookingId] = useState<Record<string, BookingFormData>>({})
  // X로 삭제할 때 어떤 예약(그룹의 어느 서비스)을 지울지 — null이면 삭제 확인 중이 아님
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)
  const [confirmDeleteText, setConfirmDeleteText] = useState('')
  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState(false)
  const [confirmDeleteGroupText, setConfirmDeleteGroupText] = useState('')
  const [groupNote, setGroupNote] = useState('')
  const [customerSearch, setCustomerSearch] = useState('')
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false)
  const [customerModalOpen, setCustomerModalOpen] = useState(false)
  const [customerDetailOpen, setCustomerDetailOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)
  const [errors, setErrors] = useState<Partial<Record<keyof BookingFormData, string>>>({})
  const [dropdownPos, setDropdownPos] = useState<{ top: number; left: number; width: number } | null>(null)
  const customerWrapRef = useRef<HTMLDivElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const customerOptionRefs = useRef<(HTMLButtonElement | null)[]>([])

  // 생성(create) 모드 전용 — 한 방문에 서비스를 여러 개 쌓는 "candidate + 누적 리스트" 패턴
  const [visits, setVisits] = useState<VisitRow[]>([])
  const [candidateServiceId, setCandidateServiceId] = useState<string | undefined>(undefined)
  const [candidateStaffId, setCandidateStaffId] = useState<string | undefined>(undefined)
  const [candidateStartTime, setCandidateStartTime] = useState('10:00')
  // 서비스 선택/시작시간 변경 시 소요시간만큼 자동 계산되지만, 직원이 직접 늘리거나 줄일 수
  // 있음(2026-11-14) — 그 서비스가 이 손님한테는 평소보다 더/덜 걸릴 때
  const [candidateEndTime, setCandidateEndTime] = useState('10:30')
  const [candidateNote, setCandidateNote] = useState('')
  const [candidateError, setCandidateError] = useState<string | undefined>(undefined)

  const handleCreateCustomer = async (data: CustomerInput) => {
    try {
      const created = await createCustomerMut.mutateAsync(data)
      setForm((prev) => ({ ...prev, customer_name: created.name, customer_id: created.customer_id }))
      setCustomerSearch(created.name)
      setErrors((prev) => ({ ...prev, customer_name: undefined }))
      setCustomerModalOpen(false)
      setShowCustomerDropdown(false)
    } catch {
      // 실패 토스트는 useCreateCustomer의 onError에서 이미 표시됨 — 모달은 열어둬서 재시도 가능하게 함
    }
  }

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase()
    if (!q) return []
    // 입력창은 "195-8"처럼 자동으로 하이픈이 붙지만, 저장된 번호 "010-3754-1958"엔 그 조합이
    // 그대로 안 들어있어서 하이픈 빼고 숫자만 비교해야 뒷자리 검색이 맞음
    const digitsOnly = customerSearch.replace(/-/g, '')
    return customerList
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) || c.phone.replace(/-/g, '').includes(digitsOnly)
      )
      .slice(0, 8)
  }, [customerList, customerSearch])

  // 동명이인이면 검색 결과에 기존 고객이 떠서 '새 고객으로 추가'가 안 보이던 문제 때문에,
  // 검색어가 있으면 매칭된 고객 목록 맨 위에 추가 옵션을 항상 붙여서 같이 선택할 수 있게 함
  const showAddCustomerOption = customerSearch.trim().length > 0
  const customerIndexOffset = showAddCustomerOption ? 1 : 0
  const customerOptionCount = filteredCustomers.length + customerIndexOffset

  const handleCustomerKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showCustomerDropdown || customerOptionCount === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      const next = (highlightedIndex + 1) % customerOptionCount
      setHighlightedIndex(next)
      customerOptionRefs.current[next]?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      const next = (highlightedIndex - 1 + customerOptionCount) % customerOptionCount
      setHighlightedIndex(next)
      customerOptionRefs.current[next]?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter') {
      if (highlightedIndex < 0) return
      e.preventDefault()
      if (showAddCustomerOption && highlightedIndex === 0) {
        setCustomerModalOpen(true)
        setShowCustomerDropdown(false)
      } else {
        const picked = filteredCustomers[highlightedIndex - customerIndexOffset]
        if (!picked) return
        setForm({ ...form, customer_name: picked.name, customer_id: picked.customer_id })
        setCustomerSearch(picked.name)
        setShowCustomerDropdown(false)
      }
    } else if (e.key === 'Escape') {
      setShowCustomerDropdown(false)
    }
  }

  // 모달을 새로 '막' 열었는지(취소/닫기 후 다시 열기) 판단 — 이 경우엔 지난 세션에 쌓여있던
  // 보관함을 지우고 시작해야 함. 같은 방문의 다른 서비스로 전환할 때도 booking이 바뀌지만 그건
  // isOpen이 계속 true라서 justOpened가 아님(그때는 방금 쌓아둔 보관함을 지우면 안 됨).
  // 이 판단과 "폼 채우기"를 같은 effect 안에서 순서대로 처리해야, 비우기 전의 오래된 보관함
  // 값을 폼 채우기가 먼저 읽어버리는 타이밍 버그(취소 후 재진입 시 지난 수정값이 되살아나는 문제)가
  // 안 생김 — 두 effect로 나뉘어 있으면 state 업데이트가 다음 렌더에야 반영돼서 이 문제가 생겼었음
  const wasOpenRef = useRef(false)

  // useEffect(화면 그려진 뒤 실행)가 아니라 useLayoutEffect(그려지기 전에 실행)를 써서, 서비스를
  // 전환한 직후 "새 booking인데 아직 옛 form"인 찰나의 상태가 화면에 한 프레임 깜빡이지 않게 함
  // (수정됨 점이 전환할 때마다 번쩍였다 사라지던 문제)
  useLayoutEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current
    wasOpenRef.current = isOpen
    const currentEdits = justOpened ? {} : editsByBookingId
    if (justOpened) setEditsByBookingId({})

    if (booking) {
      // 전환하면서 아직 저장 안 한 변경사항이 있으면 그걸 복원, 없으면 서버 값 그대로
      const stashed = currentEdits[booking.booking_id]
      if (stashed) {
        setForm(stashed)
        setCustomerSearch(stashed.customer_name)
      } else {
        setForm({
          date: booking.date,
          start_time: toHHMM(booking.start_time),
          end_time: toHHMM(booking.end_time),
          customer_name: booking.customer_name,
          customer_id: booking.customer_id,
          service_name: booking.service_name,
          service_id: booking.service_id,
          staff_name: booking.staff_name,
          staff_id: booking.staff_id,
          status: booking.status,
          note: booking.note,
          total_amount: booking.total_amount,
        })
        setCustomerSearch(booking.customer_name)
      }
    } else {
      setForm({
        ...defaultForm,
        date: defaultDate ?? defaultForm.date,
        customer_id: prefillCustomer?.customer_id,
        customer_name: prefillCustomer?.customer_name ?? '',
      })
      setCustomerSearch(prefillCustomer?.customer_name ?? '')
    }
    setDeleteTargetId(null)
    setConfirmDeleteText('')
    setConfirmDeleteGroup(false)
    setConfirmDeleteGroupText('')
    setGroupNote(booking?.group_note ?? '')
    setShowCustomerDropdown(false)
    setVisits([])
    setCandidateServiceId(undefined)
    setCandidateStaffId(undefined)
    setCandidateStartTime(!booking ? (defaultStartTime ?? '10:00') : '10:00')
    setCandidateEndTime(!booking ? addMinutesToTime(defaultStartTime ?? '10:00', 30) : '10:30')
    setCandidateNote('')
    setCandidateError(undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking, isOpen, defaultDate, defaultStartTime])

  useEffect(() => {
    if (!showCustomerDropdown) return
    const handler = (e: MouseEvent) => {
      const target = e.target as Node
      const insideInput = customerWrapRef.current?.contains(target)
      const insideDropdown = dropdownRef.current?.contains(target)
      if (!insideInput && !insideDropdown) {
        setShowCustomerDropdown(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [showCustomerDropdown])

  // 드롭다운을 모달 밖(document.body)으로 포털링해서 모달 자체 스크롤과 별개로 동작하게 함
  useEffect(() => {
    if (!showCustomerDropdown) return
    const updatePos = () => {
      const el = customerWrapRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      setDropdownPos({ top: rect.bottom + 4, left: rect.left, width: rect.width })
    }
    updatePos()
    window.addEventListener('resize', updatePos)
    window.addEventListener('scroll', updatePos, true)
    return () => {
      window.removeEventListener('resize', updatePos)
      window.removeEventListener('scroll', updatePos, true)
    }
  }, [showCustomerDropdown])

  const handleServiceChange = (serviceId: string) => {
    const svc = bookableServices.find((s) => s.service_id === serviceId)
    setForm({
      ...form,
      service_id: svc?.service_id,
      service_name: svc?.name ?? '',
      total_amount: svc?.price ?? form.total_amount,
      // 서비스 선택하면 소요시간만큼 종료시간 자동 계산
      end_time: svc ? addMinutesToTime(form.start_time, svc.duration_minutes) : form.end_time,
    })
  }

  const handleStartTimeChange = (startTime: string) => {
    const svc = bookableServices.find((s) => s.service_id === form.service_id)
    setForm({
      ...form,
      start_time: startTime,
      // 서비스가 이미 선택되어 있으면 소요시간 유지하면서 종료시간도 같이 이동
      end_time: svc ? addMinutesToTime(startTime, svc.duration_minutes) : form.end_time,
    })
    setErrors((p) => ({ ...p, start_time: undefined }))
  }

  const handleStaffChange = (staffId: string) => {
    const member = activeStaff.find((s) => s.shop_user_id === staffId)
    setForm({
      ...form,
      staff_id: member?.shop_user_id,
      staff_name: member?.name ?? '',
    })
  }

  const selectedCustomer = form.customer_id
    ? customerList.find((c) => c.customer_id === form.customer_id)
    : undefined

  // 결제가 끝난 예약은 예약 상세에서 메모만 수정 가능(결제 내역을 바로잡아 미수가 생기면 다시 수정 가능)
  // status로만 판단 — paid_amount는 실제 카드/현금/계좌이체로 들어온 돈만 세서, 선결제 크레딧이나
  // 회원권만으로 전액 커버된 예약은 paid_amount가 0인데도 status는 'paid'인 경우가 있음
  const isPaidComplete = !!booking && booking.status === 'paid'
  // 취소/노쇼는 이전 모달(예약 액션 모달)에서 처리되고, 예약 상세에선 조회만 가능
  const readOnly = !!booking && (booking.status === 'cancelled' || booking.status === 'noshow')
  // 환불된 예약은 취소/노쇼와 달리 메모까지 포함해서 전부 잠금(되돌릴 수 없는 처리라 흔적을
  // 그대로 보존) — "수정 잠금 해제" 같은 탈출구도 없음
  const isRefunded = !!booking && booking.status === 'refunded'
  const fieldsLocked = isPaidComplete || readOnly || isRefunded
  const isGroup = !!booking && (groupSiblings?.length ?? 0) > 0
  // 삭제 가드용 — 'unpaid'(결제 확인은 했는데 미수금 남은 상태)/'refunded'(환불 처리됨)도 paid와
  // 마찬가지로 이미 결제 처리가 된(paymentConfirmedAt != null) 예약이라 삭제하면 그 결제 기록이
  // 통째로 사라짐. 백엔드도 이 셋을 같은 기준으로 막음
  const isPaymentConfirmed = (b: { status: string }) =>
    b.status === 'paid' || b.status === 'unpaid' || b.status === 'refunded'
  const anyGroupMemberPaymentConfirmed =
    (!!booking && isPaymentConfirmed(booking)) || !!groupSiblings?.some(isPaymentConfirmed)

  // candidate(아직 목록에 안 쌓인, 입력 중인 한 줄)를 검증해서 VisitRow로 만듦 — "서비스 추가"
  // 버튼과, 한 번도 추가 안 누르고 바로 저장했을 때의 자동 추가 양쪽에서 재사용
  const buildCandidateVisit = (): VisitRow | null => {
    const service = bookableServices.find((s) => s.service_id === candidateServiceId)
    if (!service) {
      setCandidateError('서비스를 선택해주세요')
      return null
    }
    const minutes = parseTimeMinutes(candidateStartTime)
    const endMinutes = parseTimeMinutes(candidateEndTime)
    // 종료 시간을 직접 늘리거나 줄일 수 있어서(2026-11-14), 서비스 기본 소요시간이 아니라
    // 실제 입력된 시작~종료 시간 간격을 그대로 씀
    if (endMinutes <= minutes) {
      setCandidateError('종료 시간은 시작 시간보다 늦어야 해요')
      return null
    }
    if (minutes < OPERATING_START_HOUR * 60 || endMinutes > OPERATING_END_HOUR * 60) {
      setCandidateError('예약 가능 시간(오전 8:00 ~ 오후 11:00) 안에서 선택해주세요')
      return null
    }
    const staff = activeStaff.find((s) => s.shop_user_id === candidateStaffId)
    return {
      serviceId: service.service_id,
      serviceName: service.name,
      price: service.price,
      durationMinutes: endMinutes - minutes,
      staffId: staff?.shop_user_id,
      staffName: staff?.name,
      startTime: candidateStartTime,
      note: candidateNote,
    }
  }

  const addVisit = () => {
    const row = buildCandidateVisit()
    if (!row) return
    setVisits((prev) => [...prev, row])
    setCandidateServiceId(undefined)
    setCandidateStaffId(undefined)
    setCandidateStartTime('10:00')
    setCandidateEndTime('10:30')
    setCandidateNote('')
    setCandidateError(undefined)
  }

  const removeVisit = (index: number) => {
    setVisits((prev) => prev.filter((_, i) => i !== index))
  }

  const visitsTotal = visits.reduce((sum, v) => sum + v.price, 0)

  const handleSubmit = () => {
    if (booking) {
      const newErrors = validateEditForm(form)
      if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return }
      setErrors({})
      // 지금 보이는 것 + 다른 서비스로 전환하며 쌓아둔 것 전부 한 번에 반영
      const allEdits = { ...editsByBookingId, [booking.booking_id]: form }
      for (const [id, data] of Object.entries(allEdits)) {
        onUpdate(id, data)
      }
      setEditsByBookingId({})
      onUpdateDone()
      return
    }

    // 생성 모드: 쌓인 서비스가 1개면 기존 단건 생성(onSave), 2개 이상이면 그룹 생성(onSaveGroup)
    if (!form.customer_name.trim()) { setErrors({ customer_name: '고객명을 입력해 주세요' }); return }
    if (!form.customer_id) {
      setErrors({ customer_name: '등록된 고객만 선택할 수 있어요. 검색 결과에서 "새 고객으로 추가"를 눌러주세요.' })
      return
    }

    let finalVisits = visits
    if (finalVisits.length === 0) {
      const row = buildCandidateVisit()
      if (!row) return
      finalVisits = [row]
    }
    setErrors({})

    if (finalVisits.length === 1) {
      const v = finalVisits[0]
      onSave({
        date: form.date,
        start_time: v.startTime,
        end_time: addMinutesToTime(v.startTime, v.durationMinutes),
        customer_name: form.customer_name,
        customer_id: form.customer_id,
        service_name: v.serviceName,
        service_id: v.serviceId,
        staff_name: v.staffName ?? '',
        staff_id: v.staffId,
        status: 'confirmed',
        note: v.note,
        total_amount: v.price,
      })
    } else {
      onSaveGroup({
        customer_id: form.customer_id,
        visits: finalVisits.map((v) => ({
          service_id: v.serviceId,
          staff_id: v.staffId,
          date: form.date,
          start_time: v.startTime,
          end_time: addMinutesToTime(v.startTime, v.durationMinutes),
          note: v.note,
        })),
      })
    }
  }

  const handleUpdateCustomerDetail = (data: CustomerInput) => {
    if (!selectedCustomer) return
    updateCustomerMut.mutate({ id: selectedCustomer.customer_id, patch: data })
    if (
      canManage &&
      (data.is_blacklisted !== selectedCustomer.is_blacklisted ||
        data.blacklist_reason !== selectedCustomer.blacklist_reason)
    ) {
      blacklistCustomerMut.mutate({
        id: selectedCustomer.customer_id,
        isBlacklisted: data.is_blacklisted,
        reason: data.blacklist_reason,
      })
    }
    setCustomerDetailOpen(false)
  }

  const handleDeleteGroup = () => {
    if (!booking) return
    onDeleteGroup?.([booking.booking_id, ...(groupSiblings ?? []).map((b) => b.booking_id)])
  }

  // 같은 방문의 다른 서비스로 전환 — 지금 폼이 유효하지 않으면 전환을 막고, 유효하면 보관함에
  // 쌓아둔 뒤 전환(저장은 아직 안 함, '저장'을 눌러야 서버에 반영됨)
  const handleSelectBooking = (targetId: string) => {
    if (!booking || targetId === booking.booking_id) return
    const newErrors = validateEditForm(form)
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      return
    }
    setErrors({})
    // 실제로 바뀐 값이 있을 때만 보관하고, 원래 값으로 되돌렸으면 예전에 쌓아뒀던 보관 값도
    // 같이 지움 — 안 지우면 "되돌렸다가 전환"했을 때 지워야 할 옛날 수정값이 되살아나 보임
    setEditsByBookingId((prev) => {
      if (formEqualsBooking(form, booking)) {
        if (!(booking.booking_id in prev)) return prev
        const next = { ...prev }
        delete next[booking.booking_id]
        return next
      }
      return { ...prev, [booking.booking_id]: form }
    })
    onSelectBooking?.(targetId)
  }

  const handleSaveGroupMemo = () => {
    if (!booking?.booking_group_id) return
    updateGroupNoteMut.mutate({ groupId: booking.booking_group_id, note: groupNote })
  }

  // 고객 검색 블록 — 수정 모드와 생성 모드 양쪽에서 똑같이 씀
  const customerField = (
    <div className={styles.field}>
      <label className={`${styles.label} ${styles.customerNameLabel}`}>
        고객명
        {form.customer_id && (
          <>
            <span className={styles.registeredBadge}>등록 고객</span>
            <button
              type="button"
              className={styles.customerDetailBtn}
              onClick={() => setCustomerDetailOpen(true)}
              aria-label="고객 상세 보기"
            >
              <MdSearch size={14} />
            </button>
          </>
        )}
      </label>
      <div className={styles.customerWrap} ref={customerWrapRef}>
        <input
          className={`${styles.input} ${errors.customer_name ? styles.inputError : ''}`}
          type="text"
          placeholder="이름 또는 연락처로 검색"
          value={customerSearch}
          onChange={(e) => {
            const raw = e.target.value
            // 숫자(와 하이픈)만 입력 중이면 연락처 포맷으로 자동 변환 — 저장된 고객
            // 연락처도 하이픈 포맷이라 그래야 검색이 매칭됨. 이름 검색은 그대로 둠
            const val = /^[0-9-]+$/.test(raw) ? formatPhoneNumber(raw) : raw
            setCustomerSearch(val)
            setForm({ ...form, customer_name: val, customer_id: undefined })
            setErrors((p) => ({ ...p, customer_name: undefined }))
            setShowCustomerDropdown(true)
            setHighlightedIndex(0)
          }}
          onFocus={() => {
            if (filteredCustomers.length > 0 || customerSearch.trim()) setShowCustomerDropdown(true)
            setHighlightedIndex(0)
          }}
          onKeyDown={handleCustomerKeyDown}
          autoComplete="off"
        />
        {showCustomerDropdown && customerOptionCount > 0 && dropdownPos && createPortal(
          <div
            ref={dropdownRef}
            className={styles.customerDropdown}
            style={{ top: dropdownPos.top, left: dropdownPos.left, width: dropdownPos.width }}
          >
            {showAddCustomerOption && (
              <button
                ref={(el) => { customerOptionRefs.current[0] = el }}
                type="button"
                className={`${styles.customerAddOption} ${0 === highlightedIndex ? styles.customerOptionActive : ''}`}
                onMouseEnter={() => setHighlightedIndex(0)}
                onMouseDown={(e) => {
                  e.preventDefault()
                  setCustomerModalOpen(true)
                  setShowCustomerDropdown(false)
                }}
              >
                '{customerSearch.trim()}' 새 고객으로 추가
              </button>
            )}
            {filteredCustomers.map((c, idx) => {
              const optionIndex = idx + customerIndexOffset
              return (
                <button
                  key={c.customer_id}
                  ref={(el) => { customerOptionRefs.current[optionIndex] = el }}
                  type="button"
                  className={`${styles.customerOption} ${optionIndex === highlightedIndex ? styles.customerOptionActive : ''}`}
                  onMouseEnter={() => setHighlightedIndex(optionIndex)}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    setForm({ ...form, customer_name: c.name, customer_id: c.customer_id })
                    setCustomerSearch(c.name)
                    setShowCustomerDropdown(false)
                  }}
                >
                  <span className={styles.customerOptionName}>{c.name}</span>
                  <span className={styles.genderBadgeSlot}>
                    {c.gender && GENDER_SHORT[c.gender] && (
                      <StatusBadge
                        label={GENDER_SHORT[c.gender].label}
                        variant={GENDER_SHORT[c.gender].variant}
                      />
                    )}
                  </span>
                  <span className={styles.customerOptionBirth}>
                    {c.birth_date ? toShortDate(c.birth_date) : ''}
                  </span>
                  <span className={styles.customerOptionPhone}>{formatPhoneNumber(c.phone)}</span>
                </button>
              )
            })}
          </div>,
          document.body
        )}
      </div>
      {errors.customer_name && <span className={styles.fieldError}>{errors.customer_name}</span>}
    </div>
  )

  return (
    <>
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={booking ? '예약 상세' : '예약 추가'}
      size="lg"
      footer={
        confirmDeleteGroup ? (
          <>
            <button
              className={styles.cancelBtn}
              onClick={() => { setConfirmDeleteGroup(false); setConfirmDeleteGroupText('') }}
            >
              취소
            </button>
            <button
              className={styles.confirmDeleteBtn}
              disabled={confirmDeleteGroupText.trim() !== '삭제'}
              onClick={handleDeleteGroup}
            >
              삭제 확인
            </button>
          </>
        ) : deleteTargetId ? (
          <>
            <button
              className={styles.cancelBtn}
              onClick={() => { setDeleteTargetId(null); setConfirmDeleteText('') }}
            >
              취소
            </button>
            <button
              className={styles.confirmDeleteBtn}
              disabled={confirmDeleteText.trim() !== '삭제'}
              onClick={() => onDelete(deleteTargetId)}
            >
              삭제 확인
            </button>
          </>
        ) : booking ? (
          <>
            <button className={styles.deleteBtn} disabled={anyGroupMemberPaymentConfirmed} onClick={() => setConfirmDeleteGroup(true)}>
              예약 전체 삭제
            </button>
            <div style={{ flex: 1 }} />
            <button className={styles.cancelBtn} onClick={onClose}>취소</button>
            <button className={styles.saveBtn} disabled={isRefunded} onClick={handleSubmit}>저장</button>
          </>
        ) : (
          <>
            <button className={styles.cancelBtn} onClick={onClose}>취소</button>
            <button className={styles.saveBtn} onClick={handleSubmit}>저장</button>
          </>
        )
      }
    >
      {confirmDeleteGroup ? (
        <div className={styles.confirmBox}>
          <p className={styles.confirmText}>
            <strong>{booking?.customer_name}</strong>님의 이 방문 서비스 {(groupSiblings?.length ?? 0) + 1}건이 모두 삭제됩니다.
            <br />삭제된 예약은 복구할 수 없습니다.
          </p>
          <DeleteConfirmInput expected="삭제" value={confirmDeleteGroupText} onChange={setConfirmDeleteGroupText} />
        </div>
      ) : deleteTargetId ? (
        <div className={styles.confirmBox}>
          <p className={styles.confirmText}>
            <strong>{booking?.customer_name}</strong>님의{' '}
            {[booking, ...(groupSiblings ?? [])].find((b) => b?.booking_id === deleteTargetId)?.service_name} 예약을 삭제하시겠습니까?
            <br />삭제된 예약은 복구할 수 없습니다.
          </p>
          <DeleteConfirmInput
            expected="삭제"
            value={confirmDeleteText}
            onChange={setConfirmDeleteText}
          />
        </div>
      ) : booking ? (
        <div className={styles.form}>
          {booking.booking_number && (
            <p className={styles.bookingNumber}>예약번호 {booking.booking_number}</p>
          )}
          {isRefunded && (
            <div className={styles.lockBanner}>
              <span>환불 처리된 예약이라 더 이상 수정할 수 없어요</span>
            </div>
          )}
          {readOnly && !isRefunded && (
            <div className={styles.lockBanner}>
              <span>{booking?.status === 'cancelled' ? '취소된' : '노쇼 처리된'} 예약이라 메모만 수정할 수 있어요</span>
            </div>
          )}
          {isPaidComplete && !readOnly && !isRefunded && (
            <div className={styles.lockBanner}>
              <span>결제가 완료된 예약이라 메모만 수정할 수 있어요</span>
            </div>
          )}

          <div className={styles.layout}>
            <div className={styles.form}>
              <div className={styles.field}>
                <label className={styles.label}>같은 방문 서비스</label>
                <div className={styles.itemList}>
                  {[booking, ...(groupSiblings ?? [])]
                    .slice()
                    .sort((a, b) => a.start_time.localeCompare(b.start_time))
                    .map((b) => {
                      const isDirty = b.booking_id in editsByBookingId
                        || (b.booking_id === booking.booking_id && !formEqualsBooking(form, b))
                      return (
                      <div
                        key={b.booking_id}
                        className={`${styles.itemRow} ${styles.itemRowButton} ${b.booking_id === booking.booking_id ? styles.itemRowActive : ''}`}
                        onClick={() => handleSelectBooking(b.booking_id)}
                      >
                        <button
                          type="button"
                          className={styles.itemRemoveBtn}
                          disabled={isPaymentConfirmed(b)}
                          onClick={(e) => {
                            e.stopPropagation()
                            setDeleteTargetId(b.booking_id)
                            setConfirmDeleteText('')
                          }}
                        >
                          <MdClose size={14} />
                        </button>
                        <div className={styles.itemInfo}>
                          <span className={styles.itemServiceName}>
                            {b.service_name}
                            {isDirty && <span className={styles.itemDirtyDot} title="저장하지 않은 변경사항이 있어요" />}
                          </span>
                          <span className={styles.itemMeta}>
                            {toHHMM(b.start_time)}~{toHHMM(b.end_time)}
                            {b.staff_name ? ` · ${b.staff_name}` : ''}
                          </span>
                        </div>
                        <StatusBadge label={statusLabel[b.status]} variant={STATUS_VARIANT[b.status]} />
                      </div>
                      )
                    })}
                </div>
              </div>

              <div className={styles.field}>
                <label className={styles.label}>메모</label>
                <textarea
                  className={styles.textarea}
                  placeholder="요청사항, 특이사항 등"
                  value={isGroup ? groupNote : form.note}
                  onChange={(e) =>
                    isGroup ? setGroupNote(e.target.value) : setForm({ ...form, note: e.target.value })
                  }
                  rows={3}
                  disabled={isRefunded}
                />
                {!isRefunded && (
                  <button
                    type="button"
                    className={styles.memoSaveBtn}
                    onClick={isGroup ? handleSaveGroupMemo : handleSubmit}
                  >
                    메모 저장
                  </button>
                )}
              </div>
            </div>

            <fieldset className={`${styles.lockGroup} ${styles.lineList}`} disabled={fieldsLocked}>
            <div className={styles.row2}>
              <SearchSelectField
                label="서비스"
                placeholder="시술명으로 검색"
                value={form.service_id}
                options={serviceOptions}
                onSelect={handleServiceChange}
              />
              <SearchSelectField
                label="담당자"
                placeholder="이름으로 검색"
                value={form.staff_id}
                options={activeStaff.map((s) => ({ id: s.shop_user_id, name: s.name }))}
                onSelect={handleStaffChange}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>금액</label>
              <input
                className={styles.input}
                type="number"
                min={0}
                placeholder="0"
                value={form.total_amount || ''}
                onChange={(e) =>
                  setForm({ ...form, total_amount: Math.max(0, Number(e.target.value)) })
                }
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>날짜</label>
              <input
                className={styles.input}
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </div>

            <div className={styles.row2}>
              <div className={styles.field}>
                <label className={styles.label}>시작 시간</label>
                <input
                  className={`${styles.input} ${errors.start_time ? styles.inputError : ''}`}
                  type="time"
                  value={form.start_time}
                  onChange={(e) => handleStartTimeChange(e.target.value)}
                />
                {errors.start_time && <span className={styles.fieldError}>{errors.start_time}</span>}
              </div>
              <div className={styles.field}>
                <label className={styles.label}>종료 시간</label>
                <input
                  className={`${styles.input} ${errors.end_time ? styles.inputError : ''}`}
                  type="time"
                  value={form.end_time}
                  onChange={(e) => { setForm({ ...form, end_time: e.target.value }); setErrors((p) => ({ ...p, end_time: undefined })) }}
                />
                {errors.end_time && <span className={styles.fieldError}>{errors.end_time}</span>}
              </div>
            </div>

            {customerField}
            </fieldset>
          </div>
        </div>
      ) : (
        <div className={styles.layout}>
          <div className={styles.form}>
            {customerField}

            <div className={styles.field}>
              <label className={styles.label}>방문 날짜</label>
              <input
                className={styles.input}
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </div>

            <div className={styles.candidateBox}>
              <div className={styles.row2}>
                <SearchSelectField
                  label="서비스"
                  placeholder="시술명으로 검색"
                  value={candidateServiceId}
                  options={serviceOptions}
                  onSelect={(id) => {
                    setCandidateServiceId(id)
                    setCandidateError(undefined)
                    const svc = bookableServices.find((s) => s.service_id === id)
                    if (svc) setCandidateEndTime(addMinutesToTime(candidateStartTime, svc.duration_minutes))
                  }}
                />
                <SearchSelectField
                  label="담당자"
                  placeholder="이름으로 검색"
                  value={candidateStaffId}
                  options={activeStaff.map((s) => ({ id: s.shop_user_id, name: s.name }))}
                  onSelect={setCandidateStaffId}
                />
              </div>
              <div className={styles.row2}>
                <div className={styles.field}>
                  <label className={styles.label}>시작 시간</label>
                  <input
                    className={styles.input}
                    type="time"
                    value={candidateStartTime}
                    onChange={(e) => {
                      const newStart = e.target.value
                      // 이미 잡혀 있던 소요시간(종료-시작 간격)은 그대로 유지한 채 시간만 이동
                      const prevDuration = Math.max(parseTimeMinutes(candidateEndTime) - parseTimeMinutes(candidateStartTime), 30)
                      setCandidateStartTime(newStart)
                      setCandidateEndTime(addMinutesToTime(newStart, prevDuration))
                      setCandidateError(undefined)
                    }}
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>종료 시간</label>
                  <input
                    className={styles.input}
                    type="time"
                    value={candidateEndTime}
                    onChange={(e) => { setCandidateEndTime(e.target.value); setCandidateError(undefined) }}
                  />
                </div>
              </div>
              {candidateError && <span className={styles.fieldError}>{candidateError}</span>}
              <div className={styles.field}>
                <label className={styles.label}>메모</label>
                <textarea
                  className={styles.textarea}
                  placeholder="이 서비스에 대한 요청사항(선택)"
                  value={candidateNote}
                  onChange={(e) => setCandidateNote(e.target.value)}
                  rows={2}
                />
              </div>
            </div>

            <button type="button" className={styles.addItemBtn} onClick={addVisit}>
              <MdAdd size={16} />
              서비스 추가
            </button>
          </div>

          <div className={styles.lineList}>
            <div className={styles.field}>
              <label className={styles.label}>추가된 서비스</label>
              <div className={styles.itemList}>
                {visits.length === 0 && (
                  <span className={styles.itemListEmpty}>
                    왼쪽에서 서비스를 검색해 추가하세요. 서비스 1개만 넣고 바로 저장해도 돼요
                  </span>
                )}
                {visits.map((v, index) => (
                  <div key={index} className={styles.itemRow}>
                    <button type="button" className={styles.itemRemoveBtn} onClick={() => removeVisit(index)}>
                      <MdClose size={14} />
                    </button>
                    <div className={styles.itemInfo}>
                      <span className={styles.itemServiceName}>{v.serviceName}</span>
                      <span className={styles.itemMeta}>
                        {v.startTime}~{addMinutesToTime(v.startTime, v.durationMinutes)}
                        {v.staffName ? ` · ${v.staffName}` : ''}
                      </span>
                    </div>
                    <span className={styles.itemAmount}>{v.price.toLocaleString()}원</span>
                  </div>
                ))}
              </div>
            </div>

            <div className={styles.totalBox}>
              <span className={styles.totalLabel}>합계</span>
              <span className={styles.totalAmount}>{visitsTotal.toLocaleString()}원</span>
            </div>
          </div>
        </div>
      )}
    </Modal>
    <CustomerFormModal
      isOpen={customerModalOpen}
      onClose={() => setCustomerModalOpen(false)}
      customer={null}
      canManage={canManage}
      onSave={handleCreateCustomer}
      initialName={customerSearch.trim()}
    />
    <CustomerFormModal
      isOpen={customerDetailOpen}
      onClose={() => setCustomerDetailOpen(false)}
      customer={selectedCustomer ?? null}
      canManage={canManage}
      onSave={handleUpdateCustomerDetail}
    />
    </>
  )
}
