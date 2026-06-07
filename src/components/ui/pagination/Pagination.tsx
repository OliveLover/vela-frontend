import { useLayoutEffect, useRef, useState } from 'react'
import styles from './Pagination.module.css'

interface PaginationProps {
  page: number        // 0-based
  totalPages: number
  total: number
  onChange: (page: number) => void
}

function getPageItems(page: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i)
  }

  const items: (number | 'ellipsis')[] = [0]

  if (page - 2 > 1) items.push('ellipsis')

  const start = Math.max(1, page - 2)
  const end = Math.min(totalPages - 2, page + 2)
  for (let i = start; i <= end; i++) items.push(i)

  if (page + 2 < totalPages - 2) items.push('ellipsis')

  items.push(totalPages - 1)
  return items
}

export default function Pagination({ page, totalPages, total, onChange }: PaginationProps) {
  const groupRef = useRef<HTMLDivElement>(null)
  const [underline, setUnderline] = useState<{ left: number; width: number } | null>(null)

  const items = getPageItems(page, totalPages)

  useLayoutEffect(() => {
    const group = groupRef.current
    if (!group) return
    const activeBtn = group.querySelector('[data-active="true"]') as HTMLElement | null
    if (!activeBtn) return
    setUnderline({ left: activeBtn.offsetLeft, width: activeBtn.offsetWidth })
  }, [page, totalPages])

  if (total === 0) return null

  return (
    <div className={styles.wrap}>
      <button
        className={styles.prevNext}
        onClick={() => onChange(page - 1)}
        disabled={page === 0}
      >
        ◀ 이전
      </button>

      <div ref={groupRef} className={styles.group}>
        {items.map((item, i) =>
          item === 'ellipsis' ? (
            <span key={`e-${i}`} className={styles.ellipsis}>···</span>
          ) : (
            <button
              key={item}
              data-active={item === page}
              className={`${styles.pageBtn} ${item === page ? styles.active : ''}`}
              onClick={() => onChange(item)}
            >
              {item + 1}
            </button>
          )
        )}

        {underline && (
          <div
            className={styles.underline}
            style={{ left: underline.left, width: underline.width }}
          />
        )}
      </div>

      <button
        className={styles.prevNext}
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages - 1}
      >
        다음 ▶
      </button>
    </div>
  )
}
