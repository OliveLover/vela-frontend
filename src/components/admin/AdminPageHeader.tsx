import { MdClose, MdTune } from 'react-icons/md'
import PulseDot from '../ui/dot/PulseDot.tsx'
import styles from './AdminPageHeader.module.css'

interface AdminPageHeaderProps {
  title: string
  subtitle: string
  hasFilter?: boolean
  onFilterOpen?: () => void
  onFilterReset?: () => void
  children?: React.ReactNode
}

export default function AdminPageHeader({
  title,
  subtitle,
  hasFilter = false,
  onFilterOpen,
  onFilterReset,
  children,
}: AdminPageHeaderProps) {
  return (
    <div className={styles.header}>
      <div>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.subtitle}>{subtitle}</p>
      </div>
      <div className={styles.actions}>
        {children}
        {onFilterOpen && (
          <button
            className={`${styles.filterBtn} ${hasFilter ? styles.filterBtnActive : ''}`}
            onClick={onFilterOpen}
            title="필터 (Ctrl+F / ⌘F)"
          >
            <MdTune size={18} />
            {hasFilter && <PulseDot variant="adaptive" />}
          </button>
        )}
        {hasFilter && onFilterReset && (
          <button
            className={styles.filterResetBtn}
            onClick={onFilterReset}
            title="필터 초기화"
          >
            <MdClose size={14} />
            초기화
          </button>
        )}
      </div>
    </div>
  )
}
