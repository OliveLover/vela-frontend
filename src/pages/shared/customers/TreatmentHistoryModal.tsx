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
import { useSettings } from '../../../features/settings/api/useSettings.ts'
import { useAuthStore } from '../../../store/authStore.ts'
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
  }, [currentIndex, onClose, photos.length])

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
        draggable={false}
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
// 사진은 예약이 아니라 방문(그룹) 단위로 저장되므로(2026-10-14), 그룹 안 여러 예약이 있어도
// 전부 같은 사진 목록을 돌려받음 — 더 이상 예약별로 풀링해서 합칠 필요가 없음
interface PhotoGridProps {
  photos: BookingPhoto[]
  label: string
  onPhotoClick: (index: number) => void
  onUpload: () => void
  onDeletePhoto: (photoId: string) => void
  photoLimit: number
}

const MAX_VISIBLE = 5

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
              {/* <img> 대신 배경이미지 div — iOS 사파리의 <img> 전용 길게 누르기 시스템
                  미리보기를 원천 차단하기 위함 */}
              <span
                className={styles.thumbnailImg}
                style={{ backgroundImage: `url(${photo.url})` }}
                role="img"
                aria-label={`${label} ${i + 1}`}
              />
            </button>
            <button
              type="button"
              className={styles.thumbnailDeleteBtn}
              onClick={(e) => {
                e.stopPropagation()
                onDeletePhoto(photo.photo_id)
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
        {/* 업로드 버튼 — 그룹 전체 합쳐서 5장이 차면 숨김 */}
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
        {photoLimit === Infinity ? `${photos.length}장 (무제한)` : `${photos.length} / ${photoLimit}장`}
      </span>
    </div>
  )
}

// ─── 같은 방문(그룹) 예약 묶기 ─────────────────
// booking_group_id가 있으면 그걸로, 없으면(단건) 자기 booking_id로 묶어서 "방문 1건 = 카드 1장"이
// 되게 함. 사진은 백엔드가 이미 그룹 단위로 묶어서 내려주므로 첫 예약의 before_photos/after_photos를
// 그대로 쓰면 됨(같은 그룹의 모든 예약이 동일한 사진 목록을 가짐)
interface MergedVisit {
  key: string
  serviceLabel: string
  note?: string
  beforePhotos: BookingPhoto[]
  afterPhotos: BookingPhoto[]
  groupId: string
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
    const first = group[0]
    return {
      key,
      serviceLabel: group.map((b) => b.service_name).join(', '),
      note: first.group_note || first.note || undefined,
      beforePhotos: first.before_photos ?? [],
      afterPhotos: first.after_photos ?? [],
      groupId: first.booking_group_id ?? first.booking_id,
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
  // 방문(그룹)의 어느 쪽에 올리는 건지 클릭 시점에 기록해 뒀다가 onChange에서 꺼내 씀
  const [uploadTarget, setUploadTarget] = useState<{ groupId: string; type: 'before' | 'after' } | null>(null)

  const uploadMut = useUploadBookingPhoto()
  const deleteMut = useDeleteBookingPhoto()

  const { user } = useAuthStore()
  const { data: settings } = useSettings(user?.userId ?? '')
  // plan_name이 없으면 플랜 자체가 없어서 무제한, 있는데 max_photo_per_session이 null이면
  // 그 항목은 0(업로드 불가)을 의미함 — ShopSettingsResponse와 동일한 구분(2026-11-24).
  // settings 로딩 전에는 과거처럼 5장으로 보여주다가, 응답이 오면 실제 한도로 바뀜
  const photoLimit = !settings
    ? 5
    : !settings.plan_name
      ? Infinity
      : (settings.max_photo_per_session ?? 0)

  if (!isOpen || bookings.length === 0) return null

  const openUpload = (groupId: string, type: 'before' | 'after') => {
    setUploadTarget({ groupId, type })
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
          // display:none을 쓰면 iOS에서 네이티브 사진 선택기를 열고 돌아올 때 포커스 복귀 처리가
          // 꼬여서 화면이 확대된 채 고정되는 버그가 있어, 레이아웃엔 남기되 시각적으로만 숨김
          style={{ position: 'absolute', width: 1, height: 1, padding: 0, margin: -1, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 }}
          onChange={(e) => {
            const files = e.target.files
            if (!files || !uploadTarget) return
            Array.from(files).forEach((file) => {
              uploadMut.mutate({ groupId: uploadTarget.groupId, type: uploadTarget.type, file, customerId })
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
                onUpload={() => openUpload(visit.groupId, 'before')}
                onDeletePhoto={(photoId) => deleteMut.mutate({ groupId: visit.groupId, photoId, customerId })}
                photoLimit={photoLimit}
              />
              <div className={styles.photosDivider} />
              <PhotoGrid
                photos={visit.afterPhotos}
                label="시술 후"
                onPhotoClick={(i) =>
                  setLightbox({ photos: visit.afterPhotos.map((p) => p.url), index: i })
                }
                onUpload={() => openUpload(visit.groupId, 'after')}
                onDeletePhoto={(photoId) => deleteMut.mutate({ groupId: visit.groupId, photoId, customerId })}
                photoLimit={photoLimit}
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
