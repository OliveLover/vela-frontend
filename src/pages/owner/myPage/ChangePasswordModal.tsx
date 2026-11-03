import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import { useChangePassword, useChangeStaffPassword } from '../../../features/account/api/useAccount.ts'
import { useAuth } from '../../../hooks/useAuth.ts'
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
  const { signOut } = useAuth()

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  // 비밀번호 변경 성공 후 "다시 로그인해주세요" 안내로 전환된 상태 — 토스트로 갑자기 튕기면
  // 당황스러우니, 모달 안에서 확인 누를 때까지 기다렸다가 로그아웃함
  const [succeeded, setSucceeded] = useState(false)

  const handleClose = () => {
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setSucceeded(false)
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
      { onSuccess: () => setSucceeded(true) }
    )
  }

  // 비밀번호 변경 시 서버가 이 계정의 모든 refresh token을 무효화하므로(탈취된 세션 방지),
  // 확인을 누르면 지금 세션도 같이 끊고 로그인 화면으로 보냄
  const handleConfirmSucceeded = async () => {
    handleClose()
    await signOut()
  }

  if (succeeded) {
    return (
      <Modal
        isOpen={isOpen}
        onClose={handleConfirmSucceeded}
        title="비밀번호 변경"
        size="sm"
        footer={
          <button className={styles.confirmBtn} onClick={handleConfirmSucceeded}>확인</button>
        }
      >
        <p className={styles.successMessage}>비밀번호가 변경되었습니다. 다시 로그인해주세요.</p>
      </Modal>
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
