import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { MdChevronLeft, MdChevronRight, MdClose } from 'react-icons/md'
import styles from './Lightbox.module.css'

interface LightboxProps {
  photos: string[]
  initialIndex: number
  onClose: () => void
}

// 사진 전체화면 보기 — 시술 히스토리(TreatmentHistoryModal)의 라이트박스와 같은 모양으로,
// 사진 갤러리 페이지에서도 쓰기 위해 공용 컴포넌트로 뽑음
export default function Lightbox({ photos, initialIndex, onClose }: LightboxProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex)

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft' && currentIndex > 0) setCurrentIndex((i) => i - 1)
      if (e.key === 'ArrowRight' && currentIndex < photos.length - 1) setCurrentIndex((i) => i + 1)
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [currentIndex, onClose, photos.length])

  return createPortal(
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.topBar}>
        <span className={styles.count}>
          {currentIndex + 1} / {photos.length}
        </span>
        <button className={styles.close} onClick={onClose}>
          <MdClose size={22} />
        </button>
      </div>

      {currentIndex > 0 && (
        <button
          className={`${styles.nav} ${styles.navLeft}`}
          onClick={(e) => {
            e.stopPropagation()
            setCurrentIndex((i) => i - 1)
          }}
        >
          <MdChevronLeft size={28} />
        </button>
      )}

      <img
        src={photos[currentIndex]}
        alt=""
        className={styles.photo}
        draggable={false}
        onClick={(e) => e.stopPropagation()}
      />

      {currentIndex < photos.length - 1 && (
        <button
          className={`${styles.nav} ${styles.navRight}`}
          onClick={(e) => {
            e.stopPropagation()
            setCurrentIndex((i) => i + 1)
          }}
        >
          <MdChevronRight size={28} />
        </button>
      )}

      {photos.length > 1 && (
        <div className={styles.dots}>
          {photos.map((_, i) => (
            <span key={i} className={`${styles.dot} ${i === currentIndex ? styles.dotActive : ''}`} />
          ))}
        </div>
      )}
    </div>,
    document.body
  )
}
