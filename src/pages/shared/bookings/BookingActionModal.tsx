import { useMemo, useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import SearchSelectField from '../../../components/ui/searchSelect/SearchSelectField.tsx'
import { statusLabel } from '../../../features/bookings/constants.ts'
import type { Booking, BookingStatus } from '../../../features/bookings/types.ts'
import { useBookableStaff } from '../../../features/staff/api/useStaff.ts'
import { useAuthStore } from '../../../store/authStore.ts'
import styles from './BookingActionModal.module.css'

const statusVariant: Record<BookingStatus, 'success' | 'danger' | 'warning' | 'info' | 'neutral' | 'teal'> = {
  confirmed: 'info',
  in_progress: 'teal',
  paid: 'success',
  unpaid: 'warning',
  cancelled: 'neutral',
  noshow: 'danger',
  refunded: 'danger',
}

interface BookingActionModalProps {
  isOpen: boolean
  onClose: () => void
  booking: Booking | null
  onOpenDetail: () => void
  onAddPhoto: () => void
  onPay: () => void
  onInProgress: () => void
  onAssignStaffAndStart: (staffId: string, staffName: string) => void
  onCancel: () => void
  onNoShow: () => void
  onRestore: () => void
}

function formatTime(time: string) {
  const [h, m] = time.split(':')
  const hour = Number(h)
  return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}:${m}`
}

export default function BookingActionModal({
  isOpen,
  onClose,
  booking,
  onOpenDetail,
  onAddPhoto,
  onPay,
  onInProgress,
  onAssignStaffAndStart,
  onCancel,
  onNoShow,
  onRestore,
}: BookingActionModalProps) {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const { data: staffList = [] } = useBookableStaff(userId)
  const activeStaff = useMemo(() => staffList.filter((s) => s.is_active), [staffList])

  const [assigningStaff, setAssigningStaff] = useState(false)
  const [selectedStaffId, setSelectedStaffId] = useState<string | undefined>(undefined)

  // 모달이 어떤 경로(X/Esc/오버레이 클릭/액션 버튼 클릭)로 닫히든 담당자 지정 폼 상태를 초기화.
  // 이 컴포넌트는 언마운트 없이 재사용되므로, 안 지우면 다음에 여는 다른 예약에도 폼이 남아있음
  const resetAndRun = (fn: () => void) => {
    setAssigningStaff(false)
    setSelectedStaffId(undefined)
    fn()
  }
  const handleClose = () => resetAndRun(onClose)

  if (!booking) return null

  const readOnly = booking.status === 'cancelled' || booking.status === 'noshow'
  // 완납 여부는 status로만 판단 — paid_amount는 실제 카드/현금/계좌이체로 들어온 돈만 세서,
  // 선결제 크레딧이나 회원권만으로 전액 커버된 예약은 paid_amount가 0인데도 status는 'paid'라
  // (paid_amount > 0) 조건으로 판단하면 완납인데도 미완납처럼 취급되는 버그가 있었음
  const isPaidComplete = booking.status === 'paid'
  // 환불 처리된 예약은 되돌릴 수 없는 터미널 상태라 수납 액션 자체를 안 보여줌(예약상세에서
  // 조회만 가능 — BookingFormModal이 메모까지 포함해서 전부 잠금 처리함)
  const isRefunded = booking.status === 'refunded'
  // 결제가 끝났거나(완납) 수납 확인을 한 번이라도 거친(미수금, 0원 확인 포함) 예약은 실수로
  // 상태를 되돌리지 못하게 취소/노쇼를 막음 — 되돌리려면 수납 정보에서 수납 삭제부터 해야 함.
  // 시술이 이미 시작된 예약도 취소/노쇼가 말이 안 되니 같이 막음
  const statusActionsDisabled = isPaidComplete || booking.status === 'in_progress' || booking.status === 'unpaid' || isRefunded
  const canStartService = booking.status === 'confirmed'

  const handleStartServiceClick = () => {
    if (booking.staff_id) {
      resetAndRun(onInProgress)
    } else {
      setAssigningStaff(true)
    }
  }

  const handleAssignSave = () => {
    const staff = activeStaff.find((s) => s.shop_user_id === selectedStaffId)
    if (!staff) return
    resetAndRun(() => onAssignStaffAndStart(staff.shop_user_id, staff.name))
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={booking.customer_name} size="sm">
      <div className={styles.summary}>
        <div className={styles.summaryTop}>
          <span className={styles.summaryService}>{booking.service_name}</span>
          <StatusBadge
            label={booking.status === 'paid' ? '결제 완료' : statusLabel[booking.status]}
            variant={statusVariant[booking.status]}
            size="lg"
          />
        </div>
        <span className={styles.summaryTime}>
          {booking.date} · {formatTime(booking.start_time)}
        </span>
      </div>

      {assigningStaff ? (
        <>
          <p className={styles.lockNote}>담당자를 지정하면 시술중으로 바뀌어요.</p>
          <SearchSelectField
            label="담당자"
            placeholder="이름으로 검색"
            value={selectedStaffId}
            options={activeStaff.map((s) => ({ id: s.shop_user_id, name: s.name }))}
            onSelect={setSelectedStaffId}
          />
          <div className={styles.actions} style={{ marginTop: 16 }}>
            <button
              type="button"
              className={styles.actionBtn}
              onClick={() => { setAssigningStaff(false); setSelectedStaffId(undefined) }}
            >
              취소
            </button>
            <button
              type="button"
              className={`${styles.actionBtn} ${styles.actionBtnTeal}`}
              disabled={!selectedStaffId}
              onClick={handleAssignSave}
            >
              저장하고 시술중으로 변경
            </button>
          </div>
        </>
      ) : (
        <>
          {isRefunded && (
            <p className={styles.lockNote}>
              환불 처리된 예약이에요. 더 이상 되돌릴 수 없어요.
            </p>
          )}
          {readOnly && !isRefunded && (
            <p className={styles.lockNote}>
              {booking.status === 'cancelled' ? '취소된' : '노쇼 처리된'} 예약이라 예약상세는 메모만 수정할 수 있어요.
            </p>
          )}
          {(isPaidComplete || booking.status === 'unpaid') && !readOnly && !isRefunded && (
            <p className={styles.lockNote}>
              예약 상태로 되돌리려면
              <br />
              수납 정보에서 수납 내역을 삭제해 주세요.
            </p>
          )}

          <div className={styles.actions}>
            <button type="button" className={styles.actionBtn} onClick={() => resetAndRun(onOpenDetail)}>
              예약상세
            </button>
            <button type="button" className={styles.actionBtn} onClick={() => resetAndRun(onAddPhoto)}>
              사진 추가
            </button>
            {readOnly && (
              <button type="button" className={styles.actionBtn} onClick={() => resetAndRun(onRestore)}>
                예약으로 되돌리기
              </button>
            )}
            {!readOnly && !isRefunded && (
              <>
                <button
                  type="button"
                  className={`${styles.actionBtn} ${styles.actionBtnPrimary}`}
                  onClick={() => resetAndRun(onPay)}
                >
                  {isPaidComplete || booking.status === 'unpaid' ? '수납 정보' : '수납'}
                </button>
                {canStartService && (
                  <button
                    type="button"
                    className={`${styles.actionBtn} ${styles.actionBtnTeal}`}
                    onClick={handleStartServiceClick}
                  >
                    시술중
                  </button>
                )}
                {booking.status === 'in_progress' && (
                  <button type="button" className={styles.actionBtn} onClick={() => resetAndRun(onRestore)}>
                    예약으로 되돌리기
                  </button>
                )}
                {!statusActionsDisabled && (
                  <>
                    <button
                      type="button"
                      className={`${styles.actionBtn} ${styles.actionBtnMuted}`}
                      onClick={() => resetAndRun(onCancel)}
                    >
                      취소
                    </button>
                    <button
                      type="button"
                      className={`${styles.actionBtn} ${styles.actionBtnDanger}`}
                      onClick={() => resetAndRun(onNoShow)}
                    >
                      노쇼
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </>
      )}
    </Modal>
  )
}
