import styles from './PulseDot.module.css'

interface PulseDotProps {
  variant?: 'danger' | 'adaptive'  // danger: 항상 빨강 / adaptive: 라이트=파랑, 다크=빨강
  top?: number
  right?: number
}

export default function PulseDot({ variant = 'danger', top = -3, right = 0 }: PulseDotProps) {
  return (
    <span
      className={`${styles.dot} ${styles[variant]}`}
      style={{ top, right }}
    />
  )
}
