import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MdChevronLeft, MdChevronRight, MdClose } from 'react-icons/md'
import styles from './TreatmentHistoryModal.module.css'

export interface TreatmentHistory {
  history_id: string
  date: string
  service_name: string
  photo_url?: string
  memo?: string
}

interface TreatmentHistoryModalProps {
  isOpen: boolean
  onClose: () => void
  date: string
  histories: TreatmentHistory[]
}

function CardContent({ history }: { history: TreatmentHistory }) {
  return (
    <div className={styles.card}>
      {history.photo_url ? (
        <img
          src={history.photo_url}
          alt={history.service_name}
          className={styles.photo}
        />
      ) : (
        <div className={styles.photoEmpty}>
          <span>사진 없음</span>
        </div>
      )}
      <div className={styles.cardInfo}>
        <span className={styles.serviceName}>{history.service_name}</span>
        {history.memo && <p className={styles.memo}>{history.memo}</p>}
      </div>
    </div>
  )
}

export default function TreatmentHistoryModal({
  isOpen,
  onClose,
  date,
  histories,
}: TreatmentHistoryModalProps) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [nextIndex, setNextIndex] = useState<number | null>(null)
  const [sliding, setSliding] = useState(false)
  const [direction, setDirection] = useState<'left' | 'right'>('left')
  const overlayRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(0)
      setNextIndex(null)
      setSliding(false)
    }
  }, [isOpen, date])

  useEffect(() => {
    if (!isOpen) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') handlePrev()
      if (e.key === 'ArrowRight') handleNext()
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [isOpen, currentIndex, sliding])

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [isOpen])

  if (!isOpen || histories.length === 0) return null

  const slide = (dir: 'left' | 'right', newIndex: number) => {
    if (sliding) return
    setDirection(dir)
    setNextIndex(newIndex) // 새 카드 인덱스 미리 설정
    setSliding(true)
    setTimeout(() => {
      setCurrentIndex(newIndex)
      setNextIndex(null)
      setSliding(false)
    }, 300)
  }

  const handlePrev = () => {
    if (currentIndex > 0) slide('right', currentIndex - 1)
  }

  const handleNext = () => {
    if (currentIndex < histories.length - 1) slide('left', currentIndex + 1)
  }

  const formattedDate = new Date(date).toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  return createPortal(
    <div
      className={styles.overlay}
      ref={overlayRef}
      onClick={(e) => {
        if (e.target === overlayRef.current) onClose()
      }}
    >
      <div className={styles.modal}>
        {/* 헤더 */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <span className={styles.dateText}>{formattedDate}</span>
            <span className={styles.countText}>
              {(sliding && nextIndex !== null ? nextIndex : currentIndex) + 1} /{' '}
              {histories.length}
            </span>
          </div>
          <button className={styles.closeBtn} onClick={onClose}>
            <MdClose size={20} />
          </button>
        </div>

        {/* 슬라이드 영역 */}
        <div className={styles.slideWrap}>
          <button
            className={`${styles.navBtn} ${currentIndex === 0 ? styles.navBtnDisabled : ''}`}
            onClick={handlePrev}
            disabled={currentIndex === 0}
          >
            <MdChevronLeft size={24} />
          </button>

          <div className={styles.cardWrap}>
            {/* 나가는 카드 (현재) */}
            {sliding && (
              <div
                className={`${styles.cardSlide} ${direction === 'left' ? styles.exitLeft : styles.exitRight}`}
              >
                <CardContent history={histories[currentIndex]} />
              </div>
            )}
            {/* 들어오는 카드 (다음) */}
            <div
              className={`${styles.cardSlide} ${sliding ? (direction === 'left' ? styles.enterRight : styles.enterLeft) : ''}`}
            >
              <CardContent
                history={
                  histories[
                    sliding && nextIndex !== null ? nextIndex : currentIndex
                  ]
                }
              />
            </div>
          </div>

          <button
            className={`${styles.navBtn} ${currentIndex === histories.length - 1 ? styles.navBtnDisabled : ''}`}
            onClick={handleNext}
            disabled={currentIndex === histories.length - 1}
          >
            <MdChevronRight size={24} />
          </button>
        </div>

        {/* dot 인디케이터 */}
        {histories.length > 1 && (
          <div className={styles.dots}>
            {histories.map((_, i) => (
              <button
                key={i}
                className={`${styles.dot} ${i === (sliding && nextIndex !== null ? nextIndex : currentIndex) ? styles.dotActive : ''}`}
                onClick={() => {
                  if (i === currentIndex || sliding) return
                  slide(i > currentIndex ? 'left' : 'right', i)
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
