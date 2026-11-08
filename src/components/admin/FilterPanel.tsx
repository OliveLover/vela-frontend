import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MdCheck, MdSearch } from 'react-icons/md'
import styles from './FilterPanel.module.css'

type BubbleValue = string | boolean | undefined

export interface BubbleOption {
  label: string
  value: BubbleValue
}

function formatDateShort(date: string): string {
  const [, m, d] = date.split('-')
  return `${Number(m)}/${Number(d)}`
}

function formatDateRangeLabel(from?: string, to?: string): string | undefined {
  if (!from && !to) return undefined
  if (from && to) return `${formatDateShort(from)} ~ ${formatDateShort(to)}`
  if (from) return `${formatDateShort(from)}~`
  return `~${formatDateShort(to!)}`
}

export interface BubbleConfig {
  label: string
  value: BubbleValue
  onChange: (value: BubbleValue) => void
  // 기본(select) 버블은 options 중 하나를 고르는 식 — 자유 텍스트 검색이 필요하면
  // type: 'text'로 바꾸고 options 대신 textPlaceholder만 넘기면 드롭다운에 입력창이 뜸.
  // 날짜 범위가 필요하면 type: 'date-range' + dateFrom/dateTo/onDateRangeChange를 씀
  // (value는 활성 여부 표시용 마커로만 쓰고, 실제 값은 dateFrom/dateTo로 주고받음)
  type?: 'select' | 'text' | 'date-range'
  options?: BubbleOption[]
  textPlaceholder?: string
  dateFrom?: string
  dateTo?: string
  onDateRangeChange?: (from: string, to: string) => void
}

export interface FilterPanelProps {
  isOpen: boolean
  onClose: () => void
  searchPlaceholder?: string
  searchValue: string | undefined
  onSearchChange: (value: string | undefined) => void
  bubbles?: BubbleConfig[]
}

const PANEL_W = 480
const FILTER_GAP = 12

export default function FilterPanel({
  isOpen,
  onClose,
  searchPlaceholder = '검색...',
  searchValue,
  onSearchChange,
  bubbles = [],
}: FilterPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const bubblesRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [inputValue, setInputValue] = useState(searchValue ?? '')
  const [openBubbleIdx, setOpenBubbleIdx] = useState<number | null>(null)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const [panelWidth, setPanelWidth] = useState(() => Math.min(PANEL_W, window.innerWidth - 32))

  // 패널이 열리거나(isOpen) 열린 채로 검색값이 외부에서 바뀌면 위치/입력창을 다시 맞춤 — effect
  // 대신 렌더링 중 비교(React 공식 "Adjusting state when a prop changes" 패턴)로 처리
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)
  const [prevSearchValue, setPrevSearchValue] = useState(searchValue)
  if (isOpen !== prevIsOpen || searchValue !== prevSearchValue) {
    setPrevIsOpen(isOpen)
    setPrevSearchValue(searchValue)
    if (isOpen) {
      const w = Math.min(PANEL_W, window.innerWidth - 32)
      setPos({
        x: Math.max(0, (window.innerWidth - w) / 2),
        y: window.innerHeight * 0.18,
      })
      setInputValue(searchValue ?? '')
    } else {
      setPos(null)
    }
  }

  useEffect(() => {
    if (!isOpen) return
    const timer = setTimeout(() => inputRef.current?.focus(), 0)
    return () => clearTimeout(timer)
  }, [isOpen])

  // 위 effect는 검색창(PANEL_W) 너비만 기준으로 중앙에 놓는데, 버블이 많아지면 버블 묶음까지
  // 합친 실제 전체 너비가 더 넓어져서 전체가 한쪽(오른쪽)으로 쏠려 보임 — 버블이 실제로 DOM에
  // 그려진 뒤(이 effect가 처음 돈 시점) 전체 너비를 다시 재서 중앙으로 보정. `!!pos`만 의존성으로
  // 둬서 패널이 막 뜬 시점에 한 번만 보정하고, 이후 드래그로 옮긴 위치는 안 건드림
  useLayoutEffect(() => {
    if (!isOpen || !pos) return
    const panelW = panelRef.current?.offsetWidth ?? 0
    if (panelW > 0) setPanelWidth(panelW)
    const bubblesW = bubbles.length > 0 ? (bubblesRef.current?.offsetWidth ?? 0) : 0
    const gap = bubblesW > 0 ? FILTER_GAP : 0
    const totalW = panelW + gap + bubblesW
    if (totalW === 0) return
    const desiredX = Math.max(0, (window.innerWidth - totalW) / 2)
    setPos((p) => (p && Math.abs(p.x - desiredX) > 1 ? { ...p, x: desiredX } : p))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, !!pos])

  useEffect(() => {
    if (!isOpen) return
    const handler = (e: MouseEvent) => {
      const inPanel = panelRef.current?.contains(e.target as Node)
      const inBubbles = bubblesRef.current?.contains(e.target as Node)
      if (!inPanel && !inBubbles) onClose()
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [isOpen, onClose])

  useEffect(() => {
    if (!isOpen) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') onClose()
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [isOpen, onClose])

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('button')) return
    if (window.innerWidth <= 1279) return
    const panel = panelRef.current
    if (!panel || !pos) return

    const startX = e.clientX
    const startY = e.clientY
    const origX = pos.x
    const origY = pos.y
    let dragging = false

    const onMove = (me: MouseEvent) => {
      const p = panelRef.current
      if (!p) return
      if (!dragging) {
        if (Math.hypot(me.clientX - startX, me.clientY - startY) < 5) return
        dragging = true
        document.body.style.cursor = 'grabbing'
        document.body.style.userSelect = 'none'
        window.getSelection()?.removeAllRanges()
      }
      setPos({
        x: Math.max(0, Math.min(origX + me.clientX - startX, window.innerWidth - p.offsetWidth)),
        y: Math.max(0, Math.min(origY + me.clientY - startY, window.innerHeight - p.offsetHeight)),
      })
    }
    const onUp = () => {
      if (dragging) {
        document.body.style.cursor = ''
        document.body.style.userSelect = ''
      }
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }

  const handleSearchChange = (value: string) => {
    setInputValue(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      onSearchChange(value.trim() || undefined)
    }, 300)
  }

  if (!isOpen || !pos) return null

  return createPortal(
    <>
      <div
        ref={panelRef}
        className={styles.panel}
        style={{ left: pos.x, top: pos.y }}
        onMouseDown={handleMouseDown}
      >
        <div className={styles.row}>
          <MdSearch size={18} className={styles.searchIcon} />
          <input
            ref={inputRef}
            className={styles.input}
            placeholder={searchPlaceholder}
            value={inputValue}
            onChange={(e) => handleSearchChange(e.target.value)}
          />
        </div>
      </div>

      {bubbles.length > 0 && (
        <div
          ref={bubblesRef}
          className={styles.filterBubbles}
          style={{ left: pos.x + panelWidth + FILTER_GAP, top: pos.y }}
        >
          {bubbles.map((bubble, idx) => {
            const isActive = bubble.value !== undefined
            const activeLabel = bubble.type === 'text'
              ? (typeof bubble.value === 'string' ? bubble.value : undefined)
              : bubble.type === 'date-range'
                ? formatDateRangeLabel(bubble.dateFrom, bubble.dateTo)
                : bubble.options?.find((o) => o.value === bubble.value)?.label

            return (
              <div
                key={idx}
                className={styles.bubbleWrap}
                onMouseEnter={() => {
                  if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current)
                  setOpenBubbleIdx(idx)
                }}
                onMouseLeave={() => {
                  leaveTimerRef.current = setTimeout(() => setOpenBubbleIdx(null), 150)
                }}
              >
                <button className={`${styles.bubble} ${isActive ? styles.bubbleActive : ''}`}>
                  {bubble.label} : {activeLabel ?? '전체'}
                </button>

                {openBubbleIdx === idx && (
                  <div className={styles.dropdown}>
                    <div className={styles.dropdownInner}>
                      {bubble.type === 'text' ? (
                        <TextBubbleInput
                          value={typeof bubble.value === 'string' ? bubble.value : ''}
                          placeholder={bubble.textPlaceholder}
                          onChange={(v) => bubble.onChange(v || undefined)}
                        />
                      ) : bubble.type === 'date-range' ? (
                        <DateRangeBubbleInput
                          dateFrom={bubble.dateFrom ?? ''}
                          dateTo={bubble.dateTo ?? ''}
                          onChange={(from, to) => {
                            bubble.onChange(from || to ? 'x' : undefined)
                            bubble.onDateRangeChange?.(from, to)
                          }}
                        />
                      ) : (
                        bubble.options?.map((opt) => (
                          <button
                            key={String(opt.value)}
                            className={`${styles.dropdownItem} ${bubble.value === opt.value ? styles.dropdownItemActive : ''}`}
                            onClick={() => {
                              bubble.onChange(opt.value)
                              setOpenBubbleIdx(null)
                            }}
                          >
                            {bubble.value === opt.value && <MdCheck size={14} />}
                            {opt.label}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </>,
    document.body
  )
}

interface TextBubbleInputProps {
  value: string
  placeholder?: string
  onChange: (value: string) => void
}

// 자유 텍스트 버블의 입력창 — 메인 검색창과 같은 디바운스 패턴. Enter는 패널 전체를 닫는
// 전역 Escape/Enter 핸들러로 전파되면 안 되니 여기서 막음(입력 중 Enter로 패널째 닫히는 사고 방지)
function TextBubbleInput({ value, placeholder, onChange }: TextBubbleInputProps) {
  const [inputValue, setInputValue] = useState(value)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleChange = (v: string) => {
    setInputValue(v)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => onChange(v.trim()), 300)
  }

  return (
    <div className={styles.textInputWrap}>
      <input
        className={styles.textInput}
        placeholder={placeholder}
        value={inputValue}
        autoFocus
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.stopPropagation()
            e.currentTarget.blur()
          }
        }}
      />
    </div>
  )
}

interface DateRangeBubbleInputProps {
  dateFrom: string
  dateTo: string
  onChange: (from: string, to: string) => void
}

// 날짜 범위 버블의 입력창 — 디바운스 없이 바로 반영(날짜 입력은 타이핑이 아니라 선택이라 바로 적용해도 됨)
function DateRangeBubbleInput({ dateFrom, dateTo, onChange }: DateRangeBubbleInputProps) {
  return (
    <div className={styles.dateRangeWrap}>
      <input
        type="date"
        className={styles.dateRangeInput}
        value={dateFrom}
        max={dateTo || undefined}
        onChange={(e) => onChange(e.target.value, dateTo)}
      />
      <span className={styles.dateRangeTilde}>~</span>
      <input
        type="date"
        className={styles.dateRangeInput}
        value={dateTo}
        min={dateFrom || undefined}
        onChange={(e) => onChange(dateFrom, e.target.value)}
      />
    </div>
  )
}
