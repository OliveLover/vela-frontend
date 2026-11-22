import { useLayoutEffect, useMemo, useRef, useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { MdSearch } from 'react-icons/md'
import Modal from '../../../components/ui/modal/Modal.tsx'
import DeleteConfirmInput from '../../../components/ui/deleteConfirmInput/DeleteConfirmInput.tsx'
import SearchSelectField from '../../../components/ui/searchSelect/SearchSelectField.tsx'
import {
  useBlacklistCustomer,
  useCreateCustomer,
  useCustomers,
  useUpdateCustomer,
} from '../../../features/customers/api/useCustomers.ts'
import type { CustomerInput } from '../../../features/customers/types.ts'
import CustomerFormModal from '../customers/CustomerFormModal.tsx'
import { useBookableStaff } from '../../../features/staff/api/useStaff.ts'
import type { Consultation, ConsultationFormData } from '../../../features/consultations/types.ts'
import { OPERATING_END_HOUR, OPERATING_START_HOUR } from '../../../features/bookings/constants.ts'
import { addMinutesToTime, parseTimeMinutes, toHHMM } from '../../../features/bookings/timeUtils.ts'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import { formatPhoneNumber } from '../../../utils/format.ts'
import styles from './BookingFormModal.module.css'

// 상담은 서비스가 없어 시작/종료 시간을 둘 다 직접 입력받음(예약처럼 서비스 소요시간으로
// 종료시간을 자동 계산하지 않음) — 이 점만 빼면 BookingFormModal과 같은 패턴
function validateForm(form: ConsultationFormData): Partial<Record<keyof ConsultationFormData, string>> {
  const newErrors: Partial<Record<keyof ConsultationFormData, string>> = {}
  if (!form.customer_name.trim()) newErrors.customer_name = '고객명을 입력해 주세요'
  if (!form.start_time) newErrors.start_time = '시작 시간을 입력해 주세요'
  if (!form.end_time) newErrors.end_time = '종료 시간을 입력해 주세요'
  if (form.start_time && form.end_time) {
    if (parseTimeMinutes(form.start_time) >= parseTimeMinutes(form.end_time)) {
      newErrors.end_time = '종료 시간은 시작 시간보다 늦어야 해요'
    } else if (
      parseTimeMinutes(form.start_time) < OPERATING_START_HOUR * 60 ||
      parseTimeMinutes(form.end_time) > OPERATING_END_HOUR * 60
    ) {
      const rangeMsg = '상담 가능 시간(오전 8:00 ~ 오후 11:00) 안에서 선택해 주세요'
      newErrors.start_time = rangeMsg
      newErrors.end_time = rangeMsg
    }
  }
  return newErrors
}

interface ConsultationFormModalProps {
  isOpen: boolean
  onClose: () => void
  consultation: Consultation | null
  defaultDate?: string
  onSave: (data: ConsultationFormData) => void
  onUpdate: (id: string, data: ConsultationFormData) => void
  onDelete: (id: string) => void
  // 상담상세에서 "예약 잡기"를 눌렀을 때 — 이 상담을 넘겨주면 부모가 BookingFormModal을
  // 생성 모드로 열면서 고객을 미리 채움
  onConvertToBooking?: (consultation: Consultation) => void
  // 타임라인 빈 칸을 클릭해서 열었을 때만 전달됨(2026-11-14) — 생성 모드에서 시작시간을 미리 채움
  defaultStartTime?: string
}

const defaultForm: ConsultationFormData = {
  date: new Date().toISOString().split('T')[0],
  start_time: '10:00',
  end_time: '10:30',
  customer_name: '',
  customer_id: undefined,
  staff_name: '',
  staff_id: undefined,
  status: 'confirmed',
  note: '',
}

export default function ConsultationFormModal({
  isOpen,
  onClose,
  consultation,
  defaultDate,
  onSave,
  onUpdate,
  onDelete,
  onConvertToBooking,
  defaultStartTime,
}: ConsultationFormModalProps) {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const canManage = user ? getActiveShop(user)?.role !== 'STAFF' : false

  const { data: staffList = [] } = useBookableStaff(userId)
  const { data: customerList = [] } = useCustomers(userId)
  const createCustomerMut = useCreateCustomer(userId)
  const updateCustomerMut = useUpdateCustomer(userId)
  const blacklistCustomerMut = useBlacklistCustomer(userId)

  const activeStaff = useMemo(() => staffList.filter((s) => s.is_active), [staffList])

  const [form, setForm] = useState<ConsultationFormData>(defaultForm)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [confirmDeleteText, setConfirmDeleteText] = useState('')
  const [customerSearch, setCustomerSearch] = useState('')
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false)
  const [customerModalOpen, setCustomerModalOpen] = useState(false)
  const [customerDetailOpen, setCustomerDetailOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)
  const [errors, setErrors] = useState<Partial<Record<keyof ConsultationFormData, string>>>({})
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
      // 실패 토스트는 useCreateCustomer의 onError에서 이미 표시됨
    }
  }

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase()
    if (!q) return []
    const digitsOnly = customerSearch.replace(/-/g, '')
    return customerList
      .filter((c) => c.name.toLowerCase().includes(q) || c.phone.replace(/-/g, '').includes(digitsOnly))
      .slice(0, 8)
  }, [customerList, customerSearch])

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

  const wasOpenRef = useRef(false)
  // 이 모달을 열거나(consultation이 바뀜) 재진입할 때 폼 전체를 그 상담 값으로 리셋 —
  // 여러 입력 필드를 한 번에 리셋해야 해서 렌더 중 파생값으로는 표현하기 어려움
  /* eslint-disable react-hooks/set-state-in-effect */
  useLayoutEffect(() => {
    wasOpenRef.current = isOpen
    if (consultation) {
      setForm({
        date: consultation.date,
        start_time: toHHMM(consultation.start_time),
        end_time: toHHMM(consultation.end_time),
        customer_name: consultation.customer_name,
        customer_id: consultation.customer_id,
        staff_name: consultation.staff_name,
        staff_id: consultation.staff_id,
        status: consultation.status,
        note: consultation.note,
      })
      setCustomerSearch(consultation.customer_name)
    } else {
      setForm({
        ...defaultForm,
        date: defaultDate ?? defaultForm.date,
        start_time: defaultStartTime ?? defaultForm.start_time,
        end_time: defaultStartTime ? addMinutesToTime(defaultStartTime, 30) : defaultForm.end_time,
      })
      setCustomerSearch('')
    }
    setConfirmDelete(false)
    setConfirmDeleteText('')
    setErrors({})
    setShowCustomerDropdown(false)
  }, [consultation, isOpen, defaultDate, defaultStartTime])
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!showCustomerDropdown) return
    const handler = (e: MouseEvent) => {
      const target = e.target as Node
      const insideInput = customerWrapRef.current?.contains(target)
      const insideDropdown = dropdownRef.current?.contains(target)
      if (!insideInput && !insideDropdown) setShowCustomerDropdown(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [showCustomerDropdown])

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

  const handleStaffChange = (staffId: string) => {
    const member = activeStaff.find((s) => s.shop_user_id === staffId)
    setForm({ ...form, staff_id: member?.shop_user_id, staff_name: member?.name ?? '' })
  }

  const selectedCustomer = form.customer_id
    ? customerList.find((c) => c.customer_id === form.customer_id)
    : undefined

  const readOnly = !!consultation && (consultation.status === 'cancelled' || consultation.status === 'noshow')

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

  const handleSubmit = () => {
    const newErrors = validateForm(form)
    if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return }
    if (!consultation && !form.customer_id) {
      setErrors({ customer_name: '등록된 고객만 선택할 수 있어요. 검색 결과에서 "새 고객으로 추가"를 눌러주세요.' })
      return
    }
    setErrors({})
    if (consultation) {
      onUpdate(consultation.consultation_id, form)
    } else {
      onSave(form)
    }
  }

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
                  {c.name} · {formatPhoneNumber(c.phone)}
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
      title={consultation ? '상담 상세' : '상담 등록'}
      size="lg"
      footer={
        confirmDelete ? (
          <>
            <button className={styles.cancelBtn} onClick={() => { setConfirmDelete(false); setConfirmDeleteText('') }}>
              취소
            </button>
            <button
              className={styles.confirmDeleteBtn}
              disabled={confirmDeleteText.trim() !== '삭제'}
              onClick={() => consultation && onDelete(consultation.consultation_id)}
            >
              삭제 확인
            </button>
          </>
        ) : consultation ? (
          <>
            <button className={styles.deleteBtn} onClick={() => setConfirmDelete(true)}>상담 삭제</button>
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
            <strong>{consultation?.customer_name}</strong>님의 상담을 삭제하시겠습니까?
            <br />삭제된 상담은 복구할 수 없습니다.
          </p>
          <DeleteConfirmInput expected="삭제" value={confirmDeleteText} onChange={setConfirmDeleteText} />
        </div>
      ) : (
        <div className={styles.form}>
          {readOnly && (
            <div className={styles.lockBanner}>
              <span>{consultation?.status === 'cancelled' ? '취소된' : '노쇼 처리된'} 상담이라 메모만 수정할 수 있어요</span>
            </div>
          )}

          <div className={styles.field}>
            <label className={styles.label}>메모</label>
            <textarea
              className={styles.textarea}
              placeholder="상담 내용, 요청사항 등"
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              rows={4}
            />
            <button type="button" className={styles.memoSaveBtn} onClick={handleSubmit}>메모 저장</button>
          </div>

          <fieldset className={styles.lockGroup} disabled={readOnly}>
            <div className={styles.field}>
              <SearchSelectField
                label="상담자"
                placeholder="이름으로 검색"
                value={form.staff_id}
                options={activeStaff.map((s) => ({ id: s.shop_user_id, name: s.name }))}
                onSelect={handleStaffChange}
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
                  onChange={(e) => { setForm({ ...form, start_time: e.target.value }); setErrors((p) => ({ ...p, start_time: undefined, end_time: undefined })) }}
                />
                {errors.start_time && <span className={styles.fieldError}>{errors.start_time}</span>}
              </div>
              <div className={styles.field}>
                <label className={styles.label}>종료 시간</label>
                <input
                  className={`${styles.input} ${errors.end_time ? styles.inputError : ''}`}
                  type="time"
                  value={form.end_time}
                  onChange={(e) => { setForm({ ...form, end_time: e.target.value }); setErrors((p) => ({ ...p, start_time: undefined, end_time: undefined })) }}
                />
                {errors.end_time && <span className={styles.fieldError}>{errors.end_time}</span>}
              </div>
            </div>

            {customerField}
          </fieldset>

          {consultation && onConvertToBooking && !readOnly && (
            <button type="button" className={styles.addItemBtn} onClick={() => onConvertToBooking(consultation)}>
              예약 잡기
            </button>
          )}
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
