import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MdCheck, MdSearch } from 'react-icons/md'
import styles from './FilterPanel.module.css'

type BubbleValue = string | boolean | undefined

export interface BubbleOption {
  label: string
  value: BubbleValue
}

export interface BubbleConfig {
  label: string
  value: BubbleValue
  options: BubbleOption[]
  onChange: (value: BubbleValue) => void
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

  useEffect(() => {
    if (isOpen) {
      const w = Math.min(PANEL_W, window.innerWidth - 32)
      setPos({
        x: Math.max(0, (window.innerWidth - w) / 2),
        y: window.innerHeight * 0.18,
      })
      setInputValue(searchValue ?? '')
      setTimeout(() => inputRef.current?.focus(), 0)
    }
  }, [isOpen, searchValue])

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

  const panelWidth = panelRef.current?.offsetWidth ?? Math.min(PANEL_W, window.innerWidth - 32)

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
            const activeLabel = bubble.options.find((o) => o.value === bubble.value)?.label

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
                      {bubble.options.map((opt) => (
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
                      ))}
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
