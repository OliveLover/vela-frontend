import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import { useChangePassword, useChangeStaffPassword } from '../../../features/account/api/useAccount.ts'
import { toast } from '../../../store/toastStore.ts'
import styles from './ChangePasswordModal.module.css'

interface ChangePasswordModalProps {
  isOpen: boolean
  onClose: () => void
  // OWNER는 /users/me/password, MANAGER·STAFF는 /staff/me/password(2026-10-24 User/ShopUser 분리)
  scope: 'owner' | 'staff'
}

export default function ChangePasswordModal({ isOpen, onClose, scope }: ChangePasswordModalProps) {
  const ownerMut = useChangePassword()
  const staffMut = useChangeStaffPassword()
  const passwordMut = scope === 'owner' ? ownerMut : staffMut

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const handleClose = () => {
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    onClose()
  }

  const handleSubmit = () => {
    if (newPassword.length < 8) {
      toast.error('새 비밀번호는 8자 이상이어야 해요')
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error('새 비밀번호가 서로 달라요')
      return
    }
    passwordMut.mutate(
      { current_password: currentPassword, new_password: newPassword },
      { onSuccess: handleClose }
    )
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="비밀번호 변경"
      size="sm"
      footer={
        <>
          <button className={styles.cancelBtn} onClick={handleClose}>취소</button>
          <button
            className={styles.confirmBtn}
            disabled={!currentPassword || !newPassword || !confirmPassword || passwordMut.isPending}
            onClick={handleSubmit}
          >
            {passwordMut.isPending ? '변경 중...' : '변경'}
          </button>
        </>
      }
    >
      <div className={styles.form}>
        <div className={styles.field}>
          <label className={styles.label}>현재 비밀번호</label>
          <input
            className={styles.input}
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
            autoFocus
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label}>새 비밀번호</label>
          <input
            className={styles.input}
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label}>새 비밀번호 확인</label>
          <input
            className={styles.input}
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
          />
        </div>
      </div>
    </Modal>
  )
}
