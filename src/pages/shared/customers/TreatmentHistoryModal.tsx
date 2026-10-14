import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  MdAddPhotoAlternate,
  MdChevronLeft,
  MdChevronRight,
  MdClose,
} from 'react-icons/md'
import Modal from '../../../components/ui/modal/Modal.tsx'
import { useDeleteBookingPhoto, useUploadBookingPhoto } from '../../../features/bookings/api/useBookingPhotos.ts'
import type { Booking, BookingPhoto } from '../../../features/bookings/types.ts'
import styles from './TreatmentHistoryModal.module.css'

interface TreatmentHistoryModalProps {
  isOpen: boolean
  onClose: () => void
  date: string
  bookings: Booking[]
  customerId: string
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
      {/* 상단 버튼들 */}
      <div className={styles.lightboxTopBar}>
        <span className={styles.lightboxCount}>
          {currentIndex + 1} / {photos.length}
        </span>
        <button className={styles.lightboxClose} onClick={onClose}>
          <MdClose size={22} />
        </button>
      </div>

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

// ─── 썸네일 그리드 ────────────────────────────
// 같은 방문(그룹)에 속한 여러 예약의 사진을 한 그리드에 모아 보여주기 때문에,
// 사진 하나하나가 어느 예약(booking_id) 소유인지 같이 들고 있어야 삭제할 수 있음
interface PooledPhoto extends BookingPhoto {
  bookingId: string
}

interface PhotoGridProps {
  photos: PooledPhoto[]
  label: string
  onPhotoClick: (index: number) => void
  onUpload: () => void
  onDeletePhoto: (bookingId: string, photoId: string) => void
  photoLimit: number
}

const MAX_VISIBLE = 7

function PhotoGrid({
  photos,
  label,
  onPhotoClick,
  onUpload,
  onDeletePhoto,
  photoLimit,
}: PhotoGridProps) {
  const visiblePhotos = photos.slice(0, MAX_VISIBLE)
  const remainingCount = photos.length - MAX_VISIBLE
  const atLimit = photos.length >= photoLimit

  return (
    <div className={styles.photoGroup}>
      <span className={styles.photoGroupLabel}>{label}</span>
      <div className={styles.thumbnailGrid}>
        {visiblePhotos.map((photo, i) => (
          <div key={photo.photo_id} className={styles.thumbnailWrap}>
            <button
              className={styles.thumbnail}
              onClick={() => onPhotoClick(i)}
            >
              <img
                src={photo.url}
                alt={`${label} ${i + 1}`}
                className={styles.thumbnailImg}
              />
            </button>
            <button
              type="button"
              className={styles.thumbnailDeleteBtn}
              onClick={(e) => {
                e.stopPropagation()
                onDeletePhoto(photo.bookingId, photo.photo_id)
              }}
              aria-label="사진 삭제"
            >
              <MdClose size={12} />
            </button>
          </div>
        ))}
        {remainingCount > 0 && (
          <button
            className={`${styles.thumbnail} ${styles.thumbnailMore}`}
            onClick={() => onPhotoClick(MAX_VISIBLE)}
          >
            <span className={styles.thumbnailMoreText}>+{remainingCount}</span>
          </button>
        )}
        {/* 업로드 버튼 — 그룹 전체 합쳐서 7장이 차면 숨김 */}
        {!atLimit && (
          <button
            className={`${styles.thumbnail} ${styles.thumbnailUpload}`}
            onClick={onUpload}
          >
            <MdAddPhotoAlternate size={22} />
          </button>
        )}
      </div>
      <span className={styles.photoLimitHint}>
        {photos.length} / {photoLimit}장
      </span>
    </div>
  )
}

// ─── 같은 방문(그룹) 예약 묶기 ─────────────────
// booking_group_id가 있으면 그걸로, 없으면(단건) 자기 booking_id로 묶어서
// "방문 1건 = 카드 1장"이 되게 하고, 전/후 사진도 그 방문 전체에서 합쳐 보여줌
interface MergedVisit {
  key: string
  serviceLabel: string
  note?: string
  beforePhotos: PooledPhoto[]
  afterPhotos: PooledPhoto[]
  uploadBookingId: string
}

function mergeVisits(bookings: Booking[]): MergedVisit[] {
  const order: string[] = []
  const groups = new Map<string, Booking[]>()
  for (const b of bookings) {
    const key = b.booking_group_id ?? b.booking_id
    const existing = groups.get(key)
    if (existing) {
      existing.push(b)
    } else {
      groups.set(key, [b])
      order.push(key)
    }
  }
  return order.map((key) => {
    const group = groups.get(key)!
    const pool = (getPhotos: (b: Booking) => BookingPhoto[] | undefined): PooledPhoto[] =>
      group.flatMap((b) => (getPhotos(b) ?? []).map((p) => ({ ...p, bookingId: b.booking_id })))
    return {
      key,
      serviceLabel: group.map((b) => b.service_name).join(', '),
      note: group[0].group_note || group[0].note || undefined,
      beforePhotos: pool((b) => b.before_photos),
      afterPhotos: pool((b) => b.after_photos),
      uploadBookingId: group[0].booking_id,
    }
  })
}

export default function TreatmentHistoryModal({
  isOpen,
  onClose,
  date,
  bookings,
  customerId,
}: TreatmentHistoryModalProps) {
  const [lightbox, setLightbox] = useState<{
    photos: string[]
    index: number
  } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  // 업로드 버튼은 카드마다·전/후 그룹마다 여러 개라 숨겨진 input 하나를 공유함 — 어느
  // 예약의 어느 그룹에 올리는 건지 클릭 시점에 기록해 뒀다가 onChange에서 꺼내 씀
  const [uploadTarget, setUploadTarget] = useState<{ bookingId: string; type: 'before' | 'after' } | null>(null)

  const uploadMut = useUploadBookingPhoto()
  const deleteMut = useDeleteBookingPhoto()

  if (!isOpen || bookings.length === 0) return null

  const openUpload = (bookingId: string, type: 'before' | 'after') => {
    setUploadTarget({ bookingId, type })
    fileInputRef.current?.click()
  }

  const formattedDate = new Date(date).toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  const visits = mergeVisits(bookings)

  // 라이트박스가 떠 있는 동안 Esc/닫기는 라이트박스만 닫고, 모달 자체는 그대로 둠
  const handleModalClose = () => {
    if (lightbox) {
      setLightbox(null)
      return
    }
    onClose()
  }

  return (
    <>
      <Modal isOpen={isOpen} onClose={handleModalClose} title={formattedDate} size="lg">
        {/* 숨겨진 파일 input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          style={{ display: 'none' }}
          onChange={(e) => {
            const files = e.target.files
            if (!files || !uploadTarget) return
            Array.from(files).forEach((file) => {
              uploadMut.mutate({ bookingId: uploadTarget.bookingId, type: uploadTarget.type, file, customerId })
            })
            e.target.value = ''
            setUploadTarget(null)
          }}
        />

        <div className={styles.countRow}>
          <span className={styles.countText}>방문 {visits.length}건</span>
        </div>

        {visits.map((visit, idx) => (
          <div key={visit.key} className={styles.treatmentCard}>
            <div className={styles.treatmentHeader}>
              <span className={styles.serviceName}>{visit.serviceLabel}</span>
              {visit.note && <span className={styles.memo}>{visit.note}</span>}
            </div>
            <div className={styles.photosRow}>
              <PhotoGrid
                photos={visit.beforePhotos}
                label="시술 전"
                onPhotoClick={(i) =>
                  setLightbox({ photos: visit.beforePhotos.map((p) => p.url), index: i })
                }
                onUpload={() => openUpload(visit.uploadBookingId, 'before')}
                onDeletePhoto={(bookingId, photoId) => deleteMut.mutate({ bookingId, photoId, customerId })}
                photoLimit={7}
              />
              <div className={styles.photosDivider} />
              <PhotoGrid
                photos={visit.afterPhotos}
                label="시술 후"
                onPhotoClick={(i) =>
                  setLightbox({ photos: visit.afterPhotos.map((p) => p.url), index: i })
                }
                onUpload={() => openUpload(visit.uploadBookingId, 'after')}
                onDeletePhoto={(bookingId, photoId) => deleteMut.mutate({ bookingId, photoId, customerId })}
                photoLimit={7}
              />
            </div>
            {idx < visits.length - 1 && <div className={styles.cardDivider} />}
          </div>
        ))}
      </Modal>

      {lightbox && (
        <Lightbox
          photos={lightbox.photos}
          initialIndex={lightbox.index}
          onClose={() => setLightbox(null)}
        />
      )}
    </>
  )
}
