import { useMemo, useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import SearchSelectField from '../../../components/ui/searchSelect/SearchSelectField.tsx'
import { consultationStatusLabel } from '../../../features/consultations/constants.ts'
import type { Consultation, ConsultationStatus } from '../../../features/consultations/types.ts'
import { useBookableStaff } from '../../../features/staff/api/useStaff.ts'
import { useAuthStore } from '../../../store/authStore.ts'
import styles from './BookingActionModal.module.css'

const statusVariant: Record<ConsultationStatus, 'teal' | 'danger' | 'info' | 'neutral'> = {
  confirmed: 'info',
  in_progress: 'teal',
  cancelled: 'neutral',
  noshow: 'danger',
}

interface ConsultationActionModalProps {
  isOpen: boolean
  onClose: () => void
  consultation: Consultation | null
  onOpenDetail: () => void
  onInProgress: () => void
  onAssignStaffAndStart: (staffId: string, staffName: string) => void
  onCancel: () => void
  onNoShow: () => void
  onRestore: () => void
  onCreateBooking: () => void
}

function formatTime(time: string) {
  const [h, m] = time.split(':')
  const hour = Number(h)
  return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}:${m}`
}

// BookingActionModal과 구조/CSS를 그대로 재사용하되 결제 개념이 전혀 없음(2026-10-11)
export default function ConsultationActionModal({
  isOpen,
  onClose,
  consultation,
  onOpenDetail,
  onInProgress,
  onAssignStaffAndStart,
  onCancel,
  onNoShow,
  onRestore,
  onCreateBooking,
}: ConsultationActionModalProps) {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const { data: staffList = [] } = useBookableStaff(userId)
  const activeStaff = useMemo(() => staffList.filter((s) => s.is_active), [staffList])

  const [assigningStaff, setAssigningStaff] = useState(false)
  const [selectedStaffId, setSelectedStaffId] = useState<string | undefined>(undefined)

  const resetAndRun = (fn: () => void) => {
    setAssigningStaff(false)
    setSelectedStaffId(undefined)
    fn()
  }
  const handleClose = () => resetAndRun(onClose)

  if (!consultation) return null

  const readOnly = consultation.status === 'cancelled' || consultation.status === 'noshow'
  const statusActionsDisabled = consultation.status === 'in_progress'
  const canStart = consultation.status === 'confirmed'

  const handleStartClick = () => {
    if (consultation.staff_id) {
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
    <Modal isOpen={isOpen} onClose={handleClose} title={consultation.customer_name} size="sm">
      <div className={styles.summary}>
        <div className={styles.summaryTop}>
          <span className={styles.summaryService}>상담</span>
          <StatusBadge
            label={consultationStatusLabel[consultation.status]}
            variant={statusVariant[consultation.status]}
            size="lg"
          />
        </div>
        <span className={styles.summaryTime}>
          {consultation.date} · {formatTime(consultation.start_time)}
        </span>
      </div>

      {assigningStaff ? (
        <>
          <p className={styles.lockNote}>상담자를 지정하면 상담중으로 바뀌어요.</p>
          <SearchSelectField
            label="상담자"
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
              저장하고 상담중으로 변경
            </button>
          </div>
        </>
      ) : (
        <>
          {readOnly && (
            <p className={styles.lockNote}>
              {consultation.status === 'cancelled' ? '취소된' : '노쇼 처리된'} 상담이라 상담상세는 메모만 수정할 수 있어요.
            </p>
          )}

          <div className={styles.actions}>
            <button type="button" className={styles.actionBtn} onClick={() => resetAndRun(onOpenDetail)}>
              상담상세
            </button>
            {readOnly && (
              <button type="button" className={styles.actionBtn} onClick={() => resetAndRun(onRestore)}>
                상담으로 되돌리기
              </button>
            )}
            {!readOnly && (
              <>
                <button
                  type="button"
                  className={`${styles.actionBtn} ${styles.actionBtnPrimary}`}
                  onClick={() => resetAndRun(onCreateBooking)}
                >
                  예약 잡기
                </button>
                {canStart && (
                  <button
                    type="button"
                    className={`${styles.actionBtn} ${styles.actionBtnTeal}`}
                    onClick={handleStartClick}
                  >
                    상담중
                  </button>
                )}
                {consultation.status === 'in_progress' && (
                  <button type="button" className={styles.actionBtn} onClick={() => resetAndRun(onRestore)}>
                    상담으로 되돌리기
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
