import { useEffect, useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import type { StaffMember } from '../../../features/staff/types.ts'
import styles from './StaffDetailModal.module.css'

interface StaffDetailModalProps {
  isOpen: boolean
  onClose: () => void
  staff: StaffMember | null
  onSaveRole: (id: string, role: string) => void
  onRemove: (id: string) => void
}

export default function StaffDetailModal({
  isOpen,
  onClose,
  staff,
  onSaveRole,
  onRemove,
}: StaffDetailModalProps) {
  const [role, setRole] = useState<string>('STAFF')
  const [confirmRemove, setConfirmRemove] = useState(false)

  useEffect(() => {
    if (staff) setRole(staff.role)
    setConfirmRemove(false)
  }, [staff, isOpen])

  if (!staff) return null

  const isActive = staff.status === 'active'

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={staff.user_name}
      size="md"
      footer={
        confirmRemove ? (
          <>
            <button className={styles.cancelBtn} onClick={() => setConfirmRemove(false)}>
              취소
            </button>
            <button className={styles.confirmResignBtn} onClick={() => onRemove(staff.id)}>
              퇴사 처리
            </button>
          </>
        ) : (
          <>
            {isActive && (
              <button className={styles.resignBtn} onClick={() => setConfirmRemove(true)}>
                퇴사 처리
              </button>
            )}
            <div style={{ flex: 1 }} />
            <button className={styles.cancelBtn} onClick={onClose}>
              취소
            </button>
            {isActive && (
              <button className={styles.saveBtn} onClick={() => onSaveRole(staff.id, role)}>
                저장
              </button>
            )}
          </>
        )
      }
    >
      {confirmRemove ? (
        <div className={styles.confirmBox}>
          <p className={styles.confirmText}>
            <strong>{staff.user_name}</strong>을 퇴사 처리하시겠습니까?
            <br />
            퇴사 처리 후 해당 스태프는 매장에 접근할 수 없습니다.
          </p>
        </div>
      ) : (
        <div className={styles.form}>
          <div className={styles.field}>
            <label className={styles.label}>이름</label>
            <input className={styles.input} type="text" value={staff.user_name} disabled />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>이메일</label>
            <input className={styles.input} type="text" value={staff.user_email} disabled />
          </div>
          {staff.user_phone && (
            <div className={styles.field}>
              <label className={styles.label}>연락처</label>
              <input className={styles.input} type="text" value={staff.user_phone} disabled />
            </div>
          )}
          <div className={styles.field}>
            <label className={styles.label}>역할</label>
            <select
              className={styles.input}
              value={role}
              onChange={(e) => setRole(e.target.value)}
              disabled={!isActive}
            >
              <option value="MANAGER">Manager</option>
              <option value="STAFF">Staff</option>
            </select>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>상태</label>
            <input
              className={styles.input}
              type="text"
              value={
                staff.status === 'active'
                  ? '활성'
                  : staff.status === 'pending'
                    ? '승인 대기'
                    : staff.status === 'rejected'
                      ? '거절'
                      : '퇴사'
              }
              disabled
            />
          </div>
          {staff.left_at && (
            <div className={styles.field}>
              <label className={styles.label}>퇴사일</label>
              <input
                className={styles.input}
                type="text"
                value={new Date(staff.left_at).toLocaleDateString('ko-KR')}
                disabled
              />
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
