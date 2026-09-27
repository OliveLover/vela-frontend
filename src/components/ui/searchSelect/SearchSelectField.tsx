import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MdKeyboardArrowDown } from 'react-icons/md'
import styles from './SearchSelectField.module.css'

export interface SearchSelectOption {
  id: string
  name: string
}

interface SearchSelectFieldProps {
  label: string
  value: string | undefined
  options: SearchSelectOption[]
  onSelect: (id: string) => void
  placeholder?: string
  error?: string
  /** false면 검색 입력 없이 클릭으로만 고르는 선택지 목록으로 동작 (예: 성별처럼 종류가 고정된 값) */
  searchable?: boolean
}

// 검색 입력 + 포털 드롭다운으로 값을 고르는 공용 필드. 예약 폼의 고객명 검색과 동일한 UX/디자인.
export default function SearchSelectField({
  label,
  value,
  options,
  onSelect,
  placeholder,
  error,
  searchable = true,
}: SearchSelectFieldProps) {
  const selected = options.find((o) => o.id === value)
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const dropRef = useRef<HTMLDivElement>(null)
  const displayValue = open && searchable ? search : (selected?.name ?? '')

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      const target = e.target as Node
      if (!wrapRef.current?.contains(target) && !dropRef.current?.contains(target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  useEffect(() => {
    if (!open) return
    const updatePos = () => {
      const el = wrapRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      setPos({ top: rect.bottom + 4, left: rect.left, width: rect.width })
    }
    updatePos()
    window.addEventListener('resize', updatePos)
    window.addEventListener('scroll', updatePos, true)
    return () => {
      window.removeEventListener('resize', updatePos)
      window.removeEventListener('scroll', updatePos, true)
    }
  }, [open])

  const filtered = useMemo(() => {
    if (!searchable) return options
    const q = search.trim().toLowerCase()
    if (!q) return options
    return options.filter((o) => o.name.toLowerCase().includes(q))
  }, [options, search, searchable])

  return (
    <div className={styles.field}>
      <label className={styles.label}>{label}</label>
      <div className={styles.wrap} ref={wrapRef}>
        <input
          className={`${styles.input} ${error ? styles.inputError : ''} ${!searchable ? styles.readOnlyInput : ''}`}
          type="text"
          placeholder={placeholder}
          value={displayValue}
          readOnly={!searchable}
          onChange={
            searchable
              ? (e) => {
                  setSearch(e.target.value)
                  if (value) onSelect('')
                }
              : undefined
          }
          onFocus={() => {
            if (searchable) setSearch(selected?.name ?? '')
            setOpen(true)
          }}
          onMouseDown={!searchable ? () => setOpen((v) => !v) : undefined}
          autoComplete="off"
        />
        {!searchable && <MdKeyboardArrowDown size={18} className={styles.chevron} />}
        {open && filtered.length > 0 && pos && createPortal(
          <div
            ref={dropRef}
            className={styles.dropdown}
            style={{ top: pos.top, left: pos.left, width: pos.width }}
          >
            {filtered.map((o) => (
              <button
                key={o.id}
                type="button"
                className={styles.option}
                onMouseDown={(e) => {
                  e.preventDefault()
                  onSelect(o.id)
                  setSearch(o.name)
                  setOpen(false)
                }}
              >
                <span className={styles.optionName}>{o.name}</span>
              </button>
            ))}
          </div>,
          document.body
        )}
      </div>
      {error && <span className={styles.fieldError}>{error}</span>}
    </div>
  )
}
