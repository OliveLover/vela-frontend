import styles from './StatusBadge.module.css'

type BadgeVariant = 'success' | 'danger' | 'warning' | 'info' | 'neutral'

interface StatusBadgeProps {
  label: string
  variant?: BadgeVariant
}

export default function StatusBadge({
  label,
  variant = 'neutral',
}: StatusBadgeProps) {
  return <span className={`${styles.badge} ${styles[variant]}`}>{label}</span>
}
