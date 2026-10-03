import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MdSearch } from 'react-icons/md'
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
import { useBookableStaff } from '../../../features/staff/api/useStaff.ts'
import type { Booking, BookingFormData } from '../../../features/bookings/types.ts'
import { OPERATING_END_HOUR, OPERATING_START_HOUR } from '../../../features/bookings/constants.ts'
import { addMinutesToTime, parseTimeMinutes, toHHMM } from '../../../features/bookings/timeUtils.ts'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import { formatPhoneNumber } from '../../../utils/format.ts'
import styles from './BookingFormModal.module.css'

const GENDER_SHORT: Record<string, { label: string; variant: 'info' | 'danger' }> = {
  MALE: { label: '남', variant: 'info' },
  FEMALE: { label: '여', variant: 'danger' },
}

function toShortDate(date?: string) {
  if (!date) return ''
  return new Date(date).toLocaleDateString('ko-KR')
}

interface BookingFormModalProps {
  isOpen: boolean
  onClose: () => void
  booking: Booking | null
  onSave: (data: BookingFormData) => void
  onDelete: (id: string) => void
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
  onSave,
  onDelete,
}: BookingFormModalProps) {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const canManage = user ? getActiveShop(user)?.role !== 'STAFF' : false

  const { data: staffList = [] } = useBookableStaff(userId)
  const { data: serviceList = [] } = useServices(userId)
  const { data: customerList = [] } = useCustomers(userId)
  const createCustomerMut = useCreateCustomer(userId)
  const updateCustomerMut = useUpdateCustomer(userId)
  const blacklistCustomerMut = useBlacklistCustomer(userId)

  const activeStaff = useMemo(
    () => staffList.filter((s) => s.is_active),
    [staffList]
  )
  const activeServices = useMemo(
    () => serviceList.filter((s) => s.is_active),
    [serviceList]
  )

  const [form, setForm] = useState<BookingFormData>(defaultForm)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [confirmDeleteText, setConfirmDeleteText] = useState('')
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

  useEffect(() => {
    if (booking) {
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
    } else {
      setForm(defaultForm)
      setCustomerSearch('')
    }
    setConfirmDelete(false)
    setConfirmDeleteText('')
    setShowCustomerDropdown(false)
  }, [booking, isOpen])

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
    const svc = activeServices.find((s) => s.service_id === serviceId)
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
    const svc = activeServices.find((s) => s.service_id === form.service_id)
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
  const fieldsLocked = isPaidComplete || readOnly

  const handleSubmit = () => {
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
    if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return }
    setErrors({})
    onSave(form)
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

  return (
    <>
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={booking ? '예약 상세' : '예약 추가'}
      size="md"
      footer={
        confirmDelete ? (
          <>
            <button
              className={styles.cancelBtn}
              onClick={() => { setConfirmDelete(false); setConfirmDeleteText('') }}
            >
              취소
            </button>
            <button
              className={styles.confirmDeleteBtn}
              disabled={confirmDeleteText.trim() !== booking?.customer_name}
              onClick={() => onDelete(booking!.booking_id)}
            >
              삭제 확인
            </button>
          </>
        ) : booking ? (
          <>
            <button className={styles.deleteBtn} disabled={isPaidComplete} onClick={() => setConfirmDelete(true)}>삭제</button>
            <div style={{ flex: 1 }} />
            <button className={styles.cancelBtn} onClick={onClose}>취소</button>
            <button className={styles.saveBtn} onClick={handleSubmit}>저장</button>
          </>
        ) : (
          <>
            <button className={styles.cancelBtn} onClick={onClose}>취소</button>
            <button className={styles.saveBtn} onClick={handleSubmit}>저장</button>
          </>
        )
      }
    >
      {confirmDelete ? (
        <div className={styles.confirmBox}>
          <p className={styles.confirmText}>
            <strong>{booking?.customer_name}</strong>님의 예약을 삭제하시겠습니까?
            <br />삭제된 예약은 복구할 수 없습니다.
          </p>
          <DeleteConfirmInput
            expected={booking?.customer_name ?? '삭제'}
            value={confirmDeleteText}
            onChange={setConfirmDeleteText}
          />
        </div>
      ) : (
        <div className={styles.form}>
          {readOnly && (
            <div className={styles.lockBanner}>
              <span>{booking?.status === 'cancelled' ? '취소된' : '노쇼 처리된'} 예약이라 메모만 수정할 수 있어요</span>
            </div>
          )}
          {isPaidComplete && !readOnly && (
            <div className={styles.lockBanner}>
              <span>결제가 완료된 예약이라 메모만 수정할 수 있어요</span>
            </div>
          )}

          <fieldset className={styles.lockGroup} disabled={fieldsLocked}>
          <div className={styles.row2}>
            <SearchSelectField
              label="서비스"
              placeholder="시술명으로 검색"
              value={form.service_id}
              options={activeServices.map((s) => ({ id: s.service_id, name: s.name }))}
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
                placeholder="이름 또는 전화번호로 검색"
                value={customerSearch}
                onChange={(e) => {
                  const raw = e.target.value
                  // 숫자(와 하이픈)만 입력 중이면 전화번호 포맷으로 자동 변환 — 저장된 고객
                  // 전화번호도 하이픈 포맷이라 그래야 검색이 매칭됨. 이름 검색은 그대로 둠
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
                        <span className={styles.customerOptionPhone}>{c.phone}</span>
                      </button>
                    )
                  })}
                </div>,
                document.body
              )}
            </div>
            {errors.customer_name && <span className={styles.fieldError}>{errors.customer_name}</span>}
          </div>
          </fieldset>

          <div className={styles.field}>
            <label className={styles.label}>메모</label>
            <textarea
              className={styles.textarea}
              placeholder="요청사항, 특이사항 등"
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              rows={3}
            />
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
