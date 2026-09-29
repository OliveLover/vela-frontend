import styles from './StatusBadge.module.css'

type BadgeVariant = 'success' | 'danger' | 'warning' | 'info' | 'neutral' | 'teal'

interface StatusBadgeProps {
  label: string
  variant?: BadgeVariant
  size?: 'sm' | 'lg'
}

export default function StatusBadge({
  label,
  variant = 'neutral',
  size = 'sm',
}: StatusBadgeProps) {
  return (
    <span className={`${styles.badge} ${styles[variant]} ${size === 'lg' ? styles.lg : ''}`}>
      {label}
    </span>
  )
}
