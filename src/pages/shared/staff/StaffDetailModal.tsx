import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import SearchSelectField from '../../../components/ui/searchSelect/SearchSelectField.tsx'
import type { StaffMember } from '../../../features/staff/types.ts'
import { useCooldownFromExpiry } from '../../../hooks/useCountdown.ts'
import { formatPhoneNumber } from '../../../utils/format.ts'
import styles from './StaffDetailModal.module.css'

const ROLE_OPTIONS = [
  { id: 'MANAGER', name: 'Manager' },
  { id: 'STAFF', name: 'Staff' },
]

interface StaffDetailModalProps {
  isOpen: boolean
  onClose: () => void
  staff: StaffMember | null
  onSave: (id: string, name: string, role: string, phone: string, isActive: boolean) => void
  onRequestDelete: (role: string, phone: string) => void
  onResetPassword: (id: string) => void
  resetPasswordPending: boolean
}

export default function StaffDetailModal({
  isOpen,
  onClose,
  staff,
  onSave,
  onRequestDelete,
  onResetPassword,
  resetPasswordPending,
}: StaffDetailModalProps) {
  const [name, setName] = useState('')
  const [role, setRole] = useState<string>('STAFF')
  const [phone, setPhone] = useState('')
  const [active, setActive] = useState(true)
  // 서버가 내려준 만료시각 기준으로 매번 다시 계산 — 모달을 닫았다 다시 열어도(staff가 같은
  // 객체 참조가 아니게 새로 내려와도) 정확한 남은 시간을 보여줌(2026-11-10)
  const resetPasswordCooldownRemaining = useCooldownFromExpiry(staff?.password_reset_expires_at, 60)

  const [prevStaff, setPrevStaff] = useState(staff)
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)
  if (staff !== prevStaff || isOpen !== prevIsOpen) {
    setPrevStaff(staff)
    setPrevIsOpen(isOpen)
    if (staff) {
      setName(staff.name)
      setRole(staff.role)
      setPhone(staff.phone ? formatPhoneNumber(staff.phone) : '')
      setActive(staff.is_active)
    }
  }

  if (!staff) return null

  const isDeactivating = staff.is_active && !active

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={name || staff.name}
      size="md"
      footer={
        <>
          {!active && (
            <button
              className={styles.resignBtn}
              onClick={() => onRequestDelete(role, phone.replace(/\D/g, ''))}
            >
              삭제
            </button>
          )}
          <button className={styles.cancelBtn} onClick={onClose}>
            취소
          </button>
          <button
            className={isDeactivating ? styles.confirmResignBtn : styles.saveBtn}
            onClick={() => onSave(staff.shop_user_id, name.trim(), role, phone.replace(/\D/g, ''), active)}
            disabled={!name.trim()}
          >
            {isDeactivating ? '비활성화' : '저장'}
          </button>
        </>
      }
    >
      <div className={styles.form}>
        {/* 프로필 사진은 본인(마이페이지)만 바꿀 수 있어서 여기선 조회만 — 직원이 직접 설정한
            사진이 없으면 이니셜만 보여줌 */}
        <div className={styles.avatarSection}>
          <div className={styles.currentAvatar}>
            {staff.picture_url ? (
              <img src={staff.picture_url} alt="" className={styles.currentAvatarImg} />
            ) : (
              <span className={styles.currentAvatarInitial}>{staff.name.charAt(0)}</span>
            )}
          </div>
        </div>
        <div className={styles.field}>
          <label className={styles.label}>이름 <span className={styles.required}>*</span></label>
          <input
            className={styles.input}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label}>이메일</label>
          <div className={styles.emailRow}>
            <input className={styles.input} type="text" value={staff.email} disabled />
            <button
              type="button"
              className={styles.resetPasswordBtn}
              onClick={() => onResetPassword(staff.shop_user_id)}
              disabled={resetPasswordPending || resetPasswordCooldownRemaining > 0}
            >
              {resetPasswordPending
                ? '발송 중...'
                : resetPasswordCooldownRemaining > 0
                  ? `${resetPasswordCooldownRemaining}초 후 다시 보내기`
                  : '비밀번호 재설정 메일 보내기'}
            </button>
          </div>
        </div>
        <div className={styles.field}>
          <label className={styles.label}>연락처</label>
          <input
            className={styles.input}
            type="tel"
            placeholder="010-1234-5678"
            value={phone}
            onChange={(e) => setPhone(formatPhoneNumber(e.target.value))}
          />
        </div>
        <SearchSelectField
          label="역할"
          searchable={false}
          value={role}
          options={ROLE_OPTIONS}
          onSelect={setRole}
          renderOption={(o) => (
            <span className={`${styles.roleBadge} ${o.id === 'MANAGER' ? styles.roleBadgeManager : styles.roleBadgeStaff}`}>
              {o.name}
            </span>
          )}
        />
        <div className={styles.field}>
          <label className={styles.label}>상태</label>
          <div className={styles.toggleRow}>
            <StatusBadge label={active ? '활성' : '비활성'} variant={active ? 'success' : 'neutral'} />
            <button
              type="button"
              className={`${styles.toggle} ${active ? styles.toggleOn : ''}`}
              onClick={() => setActive((v) => !v)}
              aria-label={active ? '비활성화로 전환' : '활성화로 전환'}
            />
          </div>
          {isDeactivating && (
            <p className={styles.confirmText}>
              비활성화하면 이 직원은 로그인할 수 없어요. 나중에 다시 활성으로 돌릴 수 있습니다.
            </p>
          )}
        </div>
        {staff.left_at && !isDeactivating && (
          <div className={styles.field}>
            <label className={styles.label}>비활성일</label>
            <input
              className={styles.input}
              type="text"
              value={new Date(staff.left_at).toLocaleDateString('ko-KR')}
              disabled
            />
          </div>
        )}
      </div>
    </Modal>
  )
}
