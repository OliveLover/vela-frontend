import { useState } from 'react'
import { MdChevronLeft, MdChevronRight } from 'react-icons/md'
import styles from './Calendar.module.css'

interface CalendarEvent {
  date: string // YYYY-MM-DD
  count?: number
  color?: string
}

interface CalendarProps {
  events?: CalendarEvent[]
  onDateClick?: (date: string) => void
  selectedDate?: string | null
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate()
}

function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay()
}

function toDateStr(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export default function Calendar({
  events = [],
  onDateClick,
  selectedDate,
}: CalendarProps) {
  const today = new Date()
  const [currentYear, setCurrentYear] = useState(today.getFullYear())
  const [currentMonth, setCurrentMonth] = useState(today.getMonth())

  const daysInMonth = getDaysInMonth(currentYear, currentMonth)
  const firstDay = getFirstDayOfMonth(currentYear, currentMonth)
  const daysInPrevMonth = getDaysInMonth(currentYear, currentMonth - 1)

  const todayStr = toDateStr(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  )

  // 이벤트 맵
  const eventMap = events.reduce<Record<string, CalendarEvent>>((acc, e) => {
    acc[e.date] = e
    return acc
  }, {})

  const prevMonth = () => {
    if (currentMonth === 0) {
      setCurrentYear((y) => y - 1)
      setCurrentMonth(11)
    } else {
      setCurrentMonth((m) => m - 1)
    }
  }

  const nextMonth = () => {
    if (currentMonth === 11) {
      setCurrentYear((y) => y + 1)
      setCurrentMonth(0)
    } else {
      setCurrentMonth((m) => m + 1)
    }
  }

  // 달력 셀 생성
  const cells: { day: number; dateStr: string; currentMonth: boolean }[] = []

  // 이전 달 날짜
  for (let i = firstDay - 1; i >= 0; i--) {
    const day = daysInPrevMonth - i
    const prevMonthIdx = currentMonth === 0 ? 11 : currentMonth - 1
    const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear
    cells.push({
      day,
      dateStr: toDateStr(prevYear, prevMonthIdx, day),
      currentMonth: false,
    })
  }

  // 현재 달 날짜
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      day: d,
      dateStr: toDateStr(currentYear, currentMonth, d),
      currentMonth: true,
    })
  }

  // 다음 달 날짜 (6주 채우기)
  const remaining = 42 - cells.length
  const nextMonthIdx = currentMonth === 11 ? 0 : currentMonth + 1
  const nextYear = currentMonth === 11 ? currentYear + 1 : currentYear
  for (let d = 1; d <= remaining; d++) {
    cells.push({
      day: d,
      dateStr: toDateStr(nextYear, nextMonthIdx, d),
      currentMonth: false,
    })
  }

  const MONTH_NAMES = [
    '1월',
    '2월',
    '3월',
    '4월',
    '5월',
    '6월',
    '7월',
    '8월',
    '9월',
    '10월',
    '11월',
    '12월',
  ]

  return (
    <div className={styles.calendar}>
      {/* 헤더 */}
      <div className={styles.header}>
        <button className={styles.navBtn} onClick={prevMonth}>
          <MdChevronLeft size={20} />
        </button>
        <div className={styles.headerTitle}>
          <span className={styles.monthName}>{MONTH_NAMES[currentMonth]}</span>
          <span className={styles.yearName}>{currentYear}</span>
        </div>
        <button className={styles.navBtn} onClick={nextMonth}>
          <MdChevronRight size={20} />
        </button>
      </div>

      {/* 요일 헤더 */}
      <div className={styles.weekdays}>
        {WEEKDAYS.map((w) => (
          <div key={w} className={styles.weekday}>
            {w}
          </div>
        ))}
      </div>

      {/* 날짜 그리드 */}
      <div className={styles.grid}>
        {cells.map((cell, i) => {
          const event = eventMap[cell.dateStr]
          const isToday = cell.dateStr === todayStr
          const isSelected = cell.dateStr === selectedDate
          const hasEvent = !!event && cell.currentMonth

          return (
            <button
              key={i}
              className={`
                ${styles.cell}
                ${!cell.currentMonth ? styles.cellOtherMonth : ''}
                ${isToday ? styles.cellToday : ''}
                ${isSelected ? styles.cellSelected : ''}
                ${hasEvent ? styles.cellHasEvent : ''}
              `}
              onClick={() => {
                if (cell.currentMonth && onDateClick) {
                  onDateClick(cell.dateStr)
                }
              }}
            >
              <span className={styles.dayNum}>{cell.day}</span>
              {hasEvent && (
                <span className={styles.eventBadge}>{event.count ?? 1}</span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
