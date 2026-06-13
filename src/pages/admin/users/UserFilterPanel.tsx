import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MdCheck, MdSearch } from 'react-icons/md'
import { roleLabel } from '../../../utils/roleLabel.ts'
import styles from './UserFilterPanel.module.css'

const ROLE_OPTIONS = [
  { label: '전체', value: undefined },
  { label: roleLabel.SUPER_ADMIN, value: 'SUPER_ADMIN' },
  { label: roleLabel.OWNER, value: 'OWNER' },
  { label: roleLabel.MANAGER, value: 'MANAGER' },
  { label: roleLabel.STAFF, value: 'STAFF' },
] as const

const PANEL_W = 480
const FILTER_GAP = 12

interface UserFilterPanelProps {
  isOpen: boolean
  onClose: () => void
  search: string | undefined
  role: string | undefined
  onFilterChange: (search: string | undefined, role: string | undefined) => void
}

export default function UserFilterPanel({
  isOpen,
  onClose,
  search,
  role,
  onFilterChange,
}: UserFilterPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const bubblesRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [inputValue, setInputValue] = useState(search ?? '')
  const [roleOpen, setRoleOpen] = useState(false)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)

  const handleBubbleEnter = () => {
    if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current)
    setRoleOpen(true)
  }
  const handleBubbleLeave = () => {
    leaveTimerRef.current = setTimeout(() => setRoleOpen(false), 150)
  }

  useEffect(() => {
    if (isOpen) {
      const w = Math.min(PANEL_W, window.innerWidth - 32)
      setPos({
        x: Math.max(0, (window.innerWidth - w) / 2),
        y: window.innerHeight * 0.18,
      })
      setInputValue(search ?? '')
      setTimeout(() => inputRef.current?.focus(), 0)
    }
  }, [isOpen, search])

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
      onFilterChange(value.trim() || undefined, role)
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
            placeholder="이름, 이메일, 전화번호로 검색..."
            value={inputValue}
            onChange={(e) => handleSearchChange(e.target.value)}
          />
        </div>
      </div>

      <div
        ref={bubblesRef}
        className={styles.filterBubbles}
        style={{ left: pos.x + panelWidth + FILTER_GAP, top: pos.y }}
      >
        <div
          className={styles.bubbleWrap}
          onMouseEnter={handleBubbleEnter}
          onMouseLeave={handleBubbleLeave}
        >
          <button
            className={`${styles.bubble} ${role !== undefined ? styles.bubbleActive : ''}`}
          >
            역할 : {ROLE_OPTIONS.find((o) => o.value === role)?.label ?? '전체'}
          </button>

          {roleOpen && (
            <div className={styles.dropdown}>
              <div className={styles.dropdownInner}>
                {ROLE_OPTIONS.map((opt) => (
                  <button
                    key={String(opt.value)}
                    className={`${styles.dropdownItem} ${role === opt.value ? styles.dropdownItemActive : ''}`}
                    onClick={() => { onFilterChange(search, opt.value); setRoleOpen(false) }}
                  >
                    {role === opt.value && <MdCheck size={14} />}
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </>,
    document.body
  )
}
