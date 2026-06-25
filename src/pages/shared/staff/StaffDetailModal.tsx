import { useEffect, useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import type { StaffMember } from '../../../features/staff/types.ts'
import styles from './StaffDetailModal.module.css'

const DEFAULT_COLOR = '#6366f1'

interface StaffDetailModalProps {
  isOpen: boolean
  onClose: () => void
  staff: StaffMember | null
  canEditColor: boolean
  onSave: (id: string, role: string, color: string) => void
  onRemove: (id: string) => void
}

export default function StaffDetailModal({
  isOpen,
  onClose,
  staff,
  canEditColor,
  onSave,
  onRemove,
}: StaffDetailModalProps) {
  const [role, setRole] = useState<string>('STAFF')
  const [color, setColor] = useState<string>(DEFAULT_COLOR)
  const [confirmRemove, setConfirmRemove] = useState(false)

  useEffect(() => {
    if (staff) {
      setRole(staff.role)
      setColor(staff.color ?? DEFAULT_COLOR)
    }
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
              <button className={styles.saveBtn} onClick={() => onSave(staff.id, role, color)}>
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
            퇴사 처리 후 해당 직원은 매장에 접근할 수 없습니다.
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
            <label className={styles.label}>예약 색상</label>
            <div className={styles.colorRow}>
              <label
                className={styles.colorSwatch}
                style={{ background: color, cursor: isActive && canEditColor ? 'pointer' : 'not-allowed' }}
                title={canEditColor ? '색상 선택' : '관리자/매니저만 변경할 수 있어요'}
              >
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  disabled={!isActive || !canEditColor}
                  style={{ position: 'absolute', opacity: 0, width: '1px', height: '1px' }}
                />
              </label>
              <span className={styles.colorHex}>{color.toUpperCase()}</span>
            </div>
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
