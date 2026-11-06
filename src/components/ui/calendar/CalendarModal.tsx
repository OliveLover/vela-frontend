import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { MdClose } from 'react-icons/md'
import Calendar from './Calendar.tsx'
import styles from './CalendarModal.module.css'

interface CalendarModalProps {
  isOpen: boolean
  onClose: () => void
  onDateSelect: (date: string) => void
  onMonthChange?: (year: number, month: number) => void
  events?: { date: string; count?: number; color?: string }[]
  selectedDate?: string | null
  title?: string
  minYear?: number
  maxYear?: number
  initialYear?: number
  initialMonth?: number
}

// 날짜 하나를 고르는 팝업 — 예약 관리 캘린더(BookingsPage)에서 쓰던 걸 공용으로 뽑아냄.
// 고객 생년월일처럼 다른 곳에서도 "날짜 하나 선택"이 필요할 때 재사용.
export default function CalendarModal({
  isOpen,
  onClose,
  onDateSelect,
  onMonthChange,
  events,
  selectedDate,
  title = '날짜 선택',
  minYear,
  maxYear,
  initialYear,
  initialMonth,
}: CalendarModalProps) {
  useEffect(() => {
    if (!isOpen) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return createPortal(
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <span className={styles.title}>{title}</span>
          <button className={styles.close} onClick={onClose}>
            <MdClose size={20} />
          </button>
        </div>
        <Calendar
          events={events}
          selectedDate={selectedDate}
          minYear={minYear}
          maxYear={maxYear}
          initialYear={initialYear}
          initialMonth={initialMonth}
          onMonthChange={onMonthChange}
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
