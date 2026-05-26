import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MdChevronLeft, MdChevronRight, MdClose } from 'react-icons/md'
import styles from './TreatmentHistoryModal.module.css'

export interface TreatmentHistory {
  history_id: string
  date: string
  service_name: string
  before_photos: string[]
  after_photos: string[]
  memo?: string
}

interface TreatmentHistoryModalProps {
  isOpen: boolean
  onClose: () => void
  date: string
  histories: TreatmentHistory[]
}

// ─── 라이트박스 ───────────────────────────────
interface LightboxProps {
  photos: string[]
  initialIndex: number
  onClose: () => void
}

function Lightbox({ photos, initialIndex, onClose }: LightboxProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex)

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft' && currentIndex > 0)
        setCurrentIndex((i) => i - 1)
      if (e.key === 'ArrowRight' && currentIndex < photos.length - 1)
        setCurrentIndex((i) => i + 1)
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [currentIndex])

  return createPortal(
    <div className={styles.lightboxOverlay} onClick={onClose}>
      <button className={styles.lightboxClose} onClick={onClose}>
        <MdClose size={24} />
      </button>

      {currentIndex > 0 && (
        <button
          className={`${styles.lightboxNav} ${styles.lightboxNavLeft}`}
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
        className={styles.lightboxPhoto}
        onClick={(e) => e.stopPropagation()}
      />

      {currentIndex < photos.length - 1 && (
        <button
          className={`${styles.lightboxNav} ${styles.lightboxNavRight}`}
          onClick={(e) => {
            e.stopPropagation()
            setCurrentIndex((i) => i + 1)
          }}
        >
          <MdChevronRight size={28} />
        </button>
      )}

      {photos.length > 1 && (
        <div className={styles.lightboxDots}>
          {photos.map((_, i) => (
            <span
              key={i}
              className={`${styles.lightboxDot} ${i === currentIndex ? styles.lightboxDotActive : ''}`}
            />
          ))}
        </div>
      )}
    </div>,
    document.body
  )
}

// ─── 썸네일 그리드 (최대 3개 + 나머지 +N) ─────
interface PhotoGridProps {
  photos: string[]
  label: string
  onPhotoClick: (index: number) => void
}

const MAX_VISIBLE = 3

function PhotoGrid({ photos, label, onPhotoClick }: PhotoGridProps) {
  const visiblePhotos = photos.slice(0, MAX_VISIBLE)
  const remainingCount = photos.length - MAX_VISIBLE

  return (
    <div className={styles.photoGroup}>
      <span className={styles.photoGroupLabel}>{label}</span>
      {photos.length === 0 ? (
        <div className={styles.photoGroupEmpty}>사진 없음</div>
      ) : (
        <div className={styles.thumbnailGrid}>
          {visiblePhotos.map((url, i) => (
            <button
              key={i}
              className={styles.thumbnail}
              onClick={() => onPhotoClick(i)}
            >
              <img
                src={url}
                alt={`${label} ${i + 1}`}
                className={styles.thumbnailImg}
              />
            </button>
          ))}
          {/* +N 버튼 */}
          {remainingCount > 0 && (
            <button
              className={`${styles.thumbnail} ${styles.thumbnailMore}`}
              onClick={() => onPhotoClick(MAX_VISIBLE)}
            >
              <span className={styles.thumbnailMoreText}>
                +{remainingCount}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default function TreatmentHistoryModal({
  isOpen,
  onClose,
  date,
  histories,
}: TreatmentHistoryModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null)
  const [lightbox, setLightbox] = useState<{
    photos: string[]
    index: number
  } | null>(null)

  useEffect(() => {
    if (!isOpen) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !lightbox) onClose()
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [isOpen, lightbox])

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

  const formattedDate = new Date(date).toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  return createPortal(
    <>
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
                시술 {histories.length}건
              </span>
            </div>
            <button className={styles.closeBtn} onClick={onClose}>
              <MdClose size={20} />
            </button>
          </div>

          {/* 시술 목록 */}
          <div className={styles.body}>
            {histories.map((h, idx) => (
              <div key={h.history_id} className={styles.treatmentCard}>
                <div className={styles.treatmentHeader}>
                  <span className={styles.serviceName}>{h.service_name}</span>
                  {h.memo && <span className={styles.memo}>{h.memo}</span>}
                </div>
                <div className={styles.photosRow}>
                  <PhotoGrid
                    photos={h.before_photos}
                    label="시술 전"
                    onPhotoClick={(i) =>
                      setLightbox({ photos: h.before_photos, index: i })
                    }
                  />
                  <div className={styles.photosDivider} />
                  <PhotoGrid
                    photos={h.after_photos}
                    label="시술 후"
                    onPhotoClick={(i) =>
                      setLightbox({ photos: h.after_photos, index: i })
                    }
                  />
                </div>
                {idx < histories.length - 1 && (
                  <div className={styles.cardDivider} />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 라이트박스 */}
      {lightbox && (
        <Lightbox
          photos={lightbox.photos}
          initialIndex={lightbox.index}
          onClose={() => setLightbox(null)}
        />
      )}
    </>,
    document.body
  )
}
