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
  /** 드롭다운 목록의 각 옵션을 커스텀하게 그리고 싶을 때(예: 역할 뱃지). 없으면 이름을 그대로 텍스트로 표시 */
  renderOption?: (option: SearchSelectOption) => React.ReactNode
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
  renderOption,
}: SearchSelectFieldProps) {
  const selected = options.find((o) => o.id === value)
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)
  const wrapRef = useRef<HTMLDivElement>(null)
  const dropRef = useRef<HTMLDivElement>(null)
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([])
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

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // 드롭다운이 열려있을 때 Esc는 그 드롭다운만 닫아야지, 상위 모달의 Esc 핸들러까지 같이 먹혀서
    // 모달 자체가 닫히면 안 됨 — stopPropagation으로 버블링을 막음(닫혀있을 땐 그대로 버블시켜서
    // 모달이 정상적으로 Esc에 반응하게 둠)
    if (e.key === 'Escape' && open) {
      e.stopPropagation()
      setOpen(false)
      return
    }
    if (!open || filtered.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      const next = (highlightedIndex + 1) % filtered.length
      setHighlightedIndex(next)
      optionRefs.current[next]?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      const next = (highlightedIndex - 1 + filtered.length) % filtered.length
      setHighlightedIndex(next)
      optionRefs.current[next]?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter') {
      const picked = filtered[highlightedIndex]
      if (!picked) return
      e.preventDefault()
      onSelect(picked.id)
      setSearch(picked.name)
      setOpen(false)
    }
  }

  return (
    <div className={styles.field}>
      {label && <label className={styles.label}>{label}</label>}
      <div className={styles.wrap} ref={wrapRef}>
        {!searchable && renderOption && selected ? (
          // 선택된 값도 옵션과 같은 커스텀 렌더(예: 역할 뱃지)로 보여줌 — input은 자식 엘리먼트를
          // 못 담아서 이 경우만 포커스/키보드 동작은 그대로 유지한 div로 바꿔치기
          <div
            className={`${styles.input} ${styles.readOnlyInput} ${styles.selectedDisplay} ${error ? styles.inputError : ''}`}
            tabIndex={0}
            role="button"
            onFocus={() => { setOpen(true); setHighlightedIndex(0) }}
            onMouseDown={() => { setOpen((v) => !v); setHighlightedIndex(0) }}
            onKeyDown={handleKeyDown}
          >
            {renderOption(selected)}
          </div>
        ) : (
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
                    // 옵션을 고르면(마우스다운에서 preventDefault해서) 입력창이 포커스를 유지한 채
                    // open만 false가 되는데, 그 상태에서 블러 없이 바로 또 수정하면 open이 그대로
                    // false라 displayValue가 계속 selected?.name만 가리켜서 입력이 화면에 안 보이고
                    // 드롭다운도 안 열리는 버그가 있었음 — 편집 중엔 항상 열어서 search값을 보여줌
                    setOpen(true)
                    if (value) onSelect('')
                    setHighlightedIndex(0)
                  }
                : undefined
            }
            onFocus={() => {
              if (searchable) setSearch(selected?.name ?? '')
              setOpen(true)
              setHighlightedIndex(0)
            }}
            onMouseDown={!searchable ? () => { setOpen((v) => !v); setHighlightedIndex(0) } : undefined}
            onKeyDown={handleKeyDown}
            autoComplete="off"
          />
        )}
        {!searchable && <MdKeyboardArrowDown size={18} className={styles.chevron} />}
        {open && filtered.length > 0 && pos && createPortal(
          <div
            ref={dropRef}
            className={styles.dropdown}
            style={{ top: pos.top, left: pos.left, width: pos.width }}
          >
            {filtered.map((o, idx) => (
              <button
                key={o.id}
                ref={(el) => { optionRefs.current[idx] = el }}
                type="button"
                className={`${styles.option} ${idx === highlightedIndex ? styles.optionActive : ''}`}
                onMouseEnter={() => setHighlightedIndex(idx)}
                onMouseDown={(e) => {
                  e.preventDefault()
                  onSelect(o.id)
                  setSearch(o.name)
                  setOpen(false)
                }}
              >
                {renderOption ? renderOption(o) : <span className={styles.optionName}>{o.name}</span>}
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
