import { useEffect, useRef, useState } from 'react'
import { MdChevronLeft, MdChevronRight, MdExpandMore } from 'react-icons/md'
import styles from './Calendar.module.css'

interface CalendarEvent {
  date: string
  count?: number
  color?: string
  // 그 날짜에 표시할 점들의 색 — 예약/상담처럼 종류별로 구분해서 보여줄 때 씀.
  // 없으면 기존처럼 color(또는 기본색) 점 하나만 표시
  dotColors?: string[]
}

interface CalendarProps {
  events?: CalendarEvent[]
  onDateClick?: (date: string) => void
  // 화살표/연·월 선택으로 "보여주는 달"이 바뀔 때마다 알려줌(날짜를 직접 클릭하는 onDateClick과는
  // 별개) — 부모가 그 달의 이벤트 데이터를 미리 가져오는 데 씀
  onMonthChange?: (year: number, month: number) => void
  selectedDate?: string | null
  /** 연/월 빠른 선택의 연도 범위(기본은 올해 ±5년) — 생년월일처럼 먼 과거까지 골라야 할 때 사용 */
  minYear?: number
  maxYear?: number
  /** 처음 열렸을 때 보여줄 연/월(기본은 오늘) — 이미 선택된 날짜가 있으면 그 달부터 보여주기 위함 */
  initialYear?: number
  initialMonth?: number
  /** 기간 선택(대시보드 "기간 조회" 등) — 둘 다 있으면 그 사이 날짜를 선으로 이어 보여줌.
   * selectedDate와는 별개 용도라 함께 안 씀 */
  rangeStart?: string | null
  rangeEnd?: string | null
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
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
  onMonthChange,
  selectedDate,
  minYear,
  maxYear,
  initialYear,
  initialMonth,
  rangeStart,
  rangeEnd,
}: CalendarProps) {
  const today = new Date()
  const [currentYear, setCurrentYear] = useState(initialYear ?? today.getFullYear())
  const [currentMonth, setCurrentMonth] = useState(initialMonth ?? today.getMonth())
  const [showPicker, setShowPicker] = useState(false)
  const pickerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!showPicker) return
    const handler = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setShowPicker(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [showPicker])

  const daysInMonth = getDaysInMonth(currentYear, currentMonth)
  const firstDay = getFirstDayOfMonth(currentYear, currentMonth)
  const daysInPrevMonth = getDaysInMonth(currentYear, currentMonth - 1)
  const todayStr = toDateStr(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  )

  const eventMap = events.reduce<Record<string, CalendarEvent>>((acc, e) => {
    acc[e.date] = e
    return acc
  }, {})

  const prevMonth = () => {
    if (currentMonth === 0) {
      setCurrentYear(currentYear - 1)
      setCurrentMonth(11)
      onMonthChange?.(currentYear - 1, 11)
    } else {
      setCurrentMonth(currentMonth - 1)
      onMonthChange?.(currentYear, currentMonth - 1)
    }
  }

  const nextMonth = () => {
    if (currentMonth === 11) {
      setCurrentYear(currentYear + 1)
      setCurrentMonth(0)
      onMonthChange?.(currentYear + 1, 0)
    } else {
      setCurrentMonth(currentMonth + 1)
      onMonthChange?.(currentYear, currentMonth + 1)
    }
  }

  const cells: {
    day: number
    dateStr: string
    currentMonth: boolean
    dayOfWeek: number
  }[] = []

  for (let i = firstDay - 1; i >= 0; i--) {
    const day = daysInPrevMonth - i
    const prevMonthIdx = currentMonth === 0 ? 11 : currentMonth - 1
    const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear
    const dow = (firstDay - 1 - i) % 7
    cells.push({
      day,
      dateStr: toDateStr(prevYear, prevMonthIdx, day),
      currentMonth: false,
      dayOfWeek: dow,
    })
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dow = (firstDay + d - 1) % 7
    cells.push({
      day: d,
      dateStr: toDateStr(currentYear, currentMonth, d),
      currentMonth: true,
      dayOfWeek: dow,
    })
  }

  const remaining = 42 - cells.length
  const nextMonthIdx = currentMonth === 11 ? 0 : currentMonth + 1
  const nextYear = currentMonth === 11 ? currentYear + 1 : currentYear
  for (let d = 1; d <= remaining; d++) {
    const dow = cells.length % 7
    cells.push({
      day: d,
      dateStr: toDateStr(nextYear, nextMonthIdx, d),
      currentMonth: false,
      dayOfWeek: dow,
    })
  }

  const yearRangeStart = minYear ?? today.getFullYear() - 5
  const yearRangeEnd = maxYear ?? today.getFullYear() + 5
  const yearRange = Array.from(
    { length: yearRangeEnd - yearRangeStart + 1 },
    (_, i) => yearRangeStart + i
  )

  return (
    <div className={styles.calendar}>
      {/* 헤더 */}
      <div className={styles.header}>
        <button className={styles.navBtn} onClick={prevMonth}>
          <MdChevronLeft size={20} />
        </button>

        <div className={styles.headerCenter} ref={pickerRef}>
          <button
            className={styles.headerTitle}
            onClick={() => setShowPicker(!showPicker)}
          >
            <span className={styles.yearName}>{currentYear}</span>
            <span className={styles.monthName}>
              {MONTH_NAMES[currentMonth]}
            </span>
            <MdExpandMore
              size={18}
              className={`${styles.expandIcon} ${showPicker ? styles.expandIconOpen : ''}`}
            />
          </button>

          {showPicker && (
            <div className={styles.picker}>
              <select
                className={styles.pickerSelect}
                value={currentYear}
                onChange={(e) => {
                  const y = Number(e.target.value)
                  setCurrentYear(y)
                  onMonthChange?.(y, currentMonth)
                }}
              >
                {yearRange.map((y) => (
                  <option key={y} value={y}>
                    {y}년
                  </option>
                ))}
              </select>
              <select
                className={styles.pickerSelect}
                value={currentMonth}
                onChange={(e) => {
                  const m = Number(e.target.value)
                  setCurrentMonth(m)
                  setShowPicker(false)
                  onMonthChange?.(currentYear, m)
                }}
              >
                {MONTH_NAMES.map((m, i) => (
                  <option key={i} value={i}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <button className={styles.navBtn} onClick={nextMonth}>
          <MdChevronRight size={20} />
        </button>
      </div>

      {/* 요일 헤더 */}
      <div className={styles.weekdays}>
        {WEEKDAYS.map((w, i) => (
          <div
            key={w}
            className={`${styles.weekday} ${i === 0 ? styles.sunday : i === 6 ? styles.saturday : ''}`}
          >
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
          const isRangeEdge = cell.dateStr === rangeStart || cell.dateStr === rangeEnd
          const isInRange = !!rangeStart && !!rangeEnd && cell.dateStr > rangeStart && cell.dateStr < rangeEnd
          const hasEvent = !!event && cell.currentMonth
          const isSunday = cell.dayOfWeek === 0
          const isSaturday = cell.dayOfWeek === 6

          return (
            <button
              key={i}
              className={`
                ${styles.cell}
                ${!cell.currentMonth ? styles.cellOtherMonth : ''}
                ${isToday ? styles.cellToday : ''}
                ${isSelected || isRangeEdge ? styles.cellSelected : ''}
                ${isInRange ? styles.cellInRange : ''}
              `}
              onClick={() => {
                if (cell.currentMonth && onDateClick) onDateClick(cell.dateStr)
              }}
            >
              <span
                className={`
                  ${styles.dayNum}
                  ${isSunday && cell.currentMonth ? styles.daySunday : ''}
                  ${isSaturday && cell.currentMonth ? styles.daySaturday : ''}
                `}
              >
                {cell.day}
              </span>
              {hasEvent && (
                <span className={styles.eventDots}>
                  {(event?.dotColors?.length ? event.dotColors : [event?.color]).map((c, idx) => (
                    <span
                      key={idx}
                      className={styles.eventDot}
                      style={c ? { background: c } : undefined}
                    />
                  ))}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
