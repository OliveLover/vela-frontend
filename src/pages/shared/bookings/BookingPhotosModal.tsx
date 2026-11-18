import { useRef, useState } from 'react'
import { MdAddPhotoAlternate, MdClose } from 'react-icons/md'
import Modal from '../../../components/ui/modal/Modal.tsx'
import Lightbox from '../../../components/ui/lightbox/Lightbox.tsx'
import { useBookingGroupPhotos, useDeleteBookingPhoto, useUploadBookingPhoto } from '../../../features/bookings/api/useBookingPhotos.ts'
import type { BookingPhoto } from '../../../features/bookings/types.ts'
import styles from './BookingPhotosModal.module.css'

interface BookingPhotosModalProps {
  isOpen: boolean
  onClose: () => void
  groupId: string | undefined
  customerId: string
  customerName: string
}

const PHOTO_LIMIT = 5

interface PhotoGridProps {
  photos: BookingPhoto[]
  label: string
  onPhotoClick: (index: number) => void
  onUpload: () => void
  onDeletePhoto: (photoId: string) => void
}

// 사진이 1장만 있어도 모달 너비가 꽉 차 보이도록, 항상 PHOTO_LIMIT칸 만큼의 자리를
// 미리 확보해둠(채워진 사진 + 업로드 버튼 1칸 + 나머지는 빈 자리 표시만)
function PhotoGrid({ photos, label, onPhotoClick, onUpload, onDeletePhoto }: PhotoGridProps) {
  const visiblePhotos = photos.slice(0, PHOTO_LIMIT)
  const atLimit = visiblePhotos.length >= PHOTO_LIMIT
  const emptySlotCount = Math.max(0, PHOTO_LIMIT - visiblePhotos.length - (atLimit ? 0 : 1))

  return (
    <div className={styles.photoGroup}>
      <span className={styles.photoGroupLabel}>{label}</span>
      <div className={styles.thumbnailGrid}>
        {visiblePhotos.map((photo, i) => (
          <div key={photo.photo_id} className={styles.thumbnailWrap}>
            <button className={styles.thumbnail} onClick={() => onPhotoClick(i)}>
              {/* <img> 대신 배경이미지 div로 렌더링 — iOS 사파리가 <img>를 길게 누르면 CSS로는
                  못 끄는 시스템 레벨 이미지 미리보기(Live Text 등)를 띄워서, 아예 그 요소
                  타입 자체를 피함 */}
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
        {!atLimit && (
          <button className={`${styles.thumbnail} ${styles.thumbnailUpload}`} onClick={onUpload}>
            <MdAddPhotoAlternate size={22} />
          </button>
        )}
        {Array.from({ length: emptySlotCount }).map((_, i) => (
          <div key={`empty-${i}`} className={styles.thumbnailEmpty} />
        ))}
      </div>
      <span className={styles.photoLimitHint}>
        {photos.length} / {PHOTO_LIMIT}장
      </span>
    </div>
  )
}

// 캘린더 예약상세 팝업(BookingActionModal)의 "사진 추가" 버튼에서 씀 — 고객 상세의
// TreatmentHistoryModal과 달리 날짜별 여러 방문을 넘나들 필요 없이 이 예약이 속한 방문
// (groupId) 하나만 다루면 되므로 훨씬 가벼운 전용 모달로 따로 둠(2026-11-08)
export default function BookingPhotosModal({
  isOpen,
  onClose,
  groupId,
  customerId,
  customerName,
}: BookingPhotosModalProps) {
  const { data: photos = [] } = useBookingGroupPhotos(groupId)
  const [lightbox, setLightbox] = useState<{ photos: string[]; index: number } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploadType, setUploadType] = useState<'before' | 'after' | null>(null)

  const uploadMut = useUploadBookingPhoto()
  const deleteMut = useDeleteBookingPhoto()

  if (!isOpen || !groupId) return null

  const beforePhotos = photos.filter((p) => p.type === 'BEFORE')
  const afterPhotos = photos.filter((p) => p.type === 'AFTER')

  const openUpload = (type: 'before' | 'after') => {
    setUploadType(type)
    fileInputRef.current?.click()
  }

  const handleModalClose = () => {
    if (lightbox) {
      setLightbox(null)
      return
    }
    onClose()
  }

  return (
    <>
      <Modal isOpen={isOpen} onClose={handleModalClose} title={`${customerName} · 시술 사진`} size="lg">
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
            if (!files || !uploadType) return
            Array.from(files).forEach((file) => {
              uploadMut.mutate({ groupId, type: uploadType, file, customerId })
            })
            e.target.value = ''
            setUploadType(null)
          }}
        />

        <div className={styles.photosRow}>
          <PhotoGrid
            photos={beforePhotos}
            label="시술 전"
            onPhotoClick={(i) => setLightbox({ photos: beforePhotos.map((p) => p.url), index: i })}
            onUpload={() => openUpload('before')}
            onDeletePhoto={(photoId) => deleteMut.mutate({ groupId, photoId, customerId })}
          />
          <div className={styles.photosDivider} />
          <PhotoGrid
            photos={afterPhotos}
            label="시술 후"
            onPhotoClick={(i) => setLightbox({ photos: afterPhotos.map((p) => p.url), index: i })}
            onUpload={() => openUpload('after')}
            onDeletePhoto={(photoId) => deleteMut.mutate({ groupId, photoId, customerId })}
          />
        </div>
      </Modal>

      {lightbox && (
        <Lightbox photos={lightbox.photos} initialIndex={lightbox.index} onClose={() => setLightbox(null)} />
      )}
    </>
  )
}
