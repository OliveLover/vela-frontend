import { useLocation } from 'react-router-dom'
import { MdMenu } from 'react-icons/md'
import { routeLabels } from '../../utils/routeLabels.ts'
import styles from './MobileHeader.module.css'

interface MobileHeaderProps {
  onMenuClick: () => void
}

function MobileHeader({ onMenuClick }: MobileHeaderProps) {
  const location = useLocation()
  const pageTitle = routeLabels[location.pathname] ?? ''

  return (
    <header className={styles.header}>
      <button className={styles.menuBtn} onClick={onMenuClick}>
        <MdMenu size={22} />
      </button>
      <span className={styles.title}>{pageTitle}</span>
    </header>
  )
}

export default MobileHeader
