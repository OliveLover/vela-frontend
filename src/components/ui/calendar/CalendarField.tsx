import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MdCalendarMonth } from 'react-icons/md'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import Calendar from './Calendar.tsx'
import CalendarModal from './CalendarModal.tsx'
import styles from './CalendarField.module.css'

interface CalendarFieldProps {
  label: string
  value: string | undefined
  onSelect: (date: string) => void
  placeholder?: string
  minYear?: number
  maxYear?: number
}

// 날짜 하나를 고르는 입력칸 — 클릭하면 바로 아래에 달력이 뜨는 팝오버(SearchSelectField와 같은
// 포지셔닝/바깥클릭 패턴). 생년월일처럼 "모달을 새로 띄우기엔 과한" 단순 날짜 선택에 씀.
export default function CalendarField({
  label,
  value,
  onSelect,
  placeholder = '연도-월-일',
  minYear,
  maxYear,
}: CalendarFieldProps) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const dropRef = useRef<HTMLDivElement>(null)
  // 모바일/태블릿에선 입력칸 바로 아래 작은 팝오버 대신 처음 만들었던 큰 모달 방식으로 — 화면이
  // 좁으면 트리거 바로 아래에 붙이는 방식이 답답하고 탭하기도 작아짐
  const isMobile = useIsMobile(1279)

  useEffect(() => {
    if (!open || isMobile) return
    const handler = (e: MouseEvent) => {
      const target = e.target as Node
      if (!wrapRef.current?.contains(target) && !dropRef.current?.contains(target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open, isMobile])

  useEffect(() => {
    if (!open || isMobile) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [open, isMobile])

  useEffect(() => {
    if (!open || isMobile) return
    const updatePos = () => {
      const el = wrapRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      setPos({ top: rect.bottom + 4, left: rect.left })
    }
    updatePos()
    window.addEventListener('resize', updatePos)
    window.addEventListener('scroll', updatePos, true)
    return () => {
      window.removeEventListener('resize', updatePos)
      window.removeEventListener('scroll', updatePos, true)
    }
  }, [open, isMobile])

  const initialYear = value ? Number(value.slice(0, 4)) : undefined
  const initialMonth = value ? Number(value.slice(5, 7)) - 1 : undefined

  return (
    <div className={styles.field}>
      {label && <label className={styles.label}>{label}</label>}
      <div className={styles.wrap} ref={wrapRef}>
        <button
          type="button"
          className={styles.trigger}
          onClick={() => setOpen((v) => !v)}
        >
          <span className={value ? undefined : styles.placeholder}>{value ?? placeholder}</span>
          <MdCalendarMonth size={18} className={styles.icon} />
        </button>
        {!isMobile && open && pos && createPortal(
          <div
            ref={dropRef}
            className={styles.dropdown}
            style={{ top: pos.top, left: pos.left }}
          >
            <Calendar
              selectedDate={value}
              minYear={minYear}
              maxYear={maxYear}
              initialYear={initialYear}
              initialMonth={initialMonth}
              onDateClick={(date) => {
                onSelect(date)
                setOpen(false)
              }}
            />
          </div>,
          document.body
        )}
      </div>
      {isMobile && (
        <CalendarModal
          isOpen={open}
          onClose={() => setOpen(false)}
          onDateSelect={onSelect}
          selectedDate={value}
          title={label || '날짜 선택'}
          minYear={minYear}
          maxYear={maxYear}
          initialYear={initialYear}
          initialMonth={initialMonth}
        />
      )}
    </div>
  )
}
