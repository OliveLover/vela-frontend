import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import apiClient from '../../../api/client.ts'
import { useCreateStaff } from '../../../features/staff/api/useStaff.ts'
import type { ShopRole } from '../../../features/staff/types.ts'
import { formatPhoneNumber } from '../../../utils/format.ts'
import styles from './AddStaffModal.module.css'

interface AddStaffModalProps {
  isOpen: boolean
  onClose: () => void
  userId: string
}

export default function AddStaffModal({ isOpen, onClose, userId }: AddStaffModalProps) {
  const [email, setEmail] = useState('')
  const [emailStatus, setEmailStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState<Extract<ShopRole, 'MANAGER' | 'STAFF'>>('STAFF')
  const [error, setError] = useState('')

  const createMut = useCreateStaff(userId)

  const reset = () => {
    setEmail('')
    setEmailStatus('idle')
    setPassword('')
    setName('')
    setPhone('')
    setRole('STAFF')
    setError('')
  }

  const handleCheckEmail = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('올바른 이메일 형식을 입력해주세요.')
      return
    }
    setError('')
    setEmailStatus('checking')
    try {
      const res = await apiClient.get<{ data: { exists: boolean } }>('/staff/check-email', {
        params: { email },
      })
      setEmailStatus(res.data.data.exists ? 'taken' : 'available')
    } catch {
      setEmailStatus('idle')
      setError('이메일 확인 중 오류가 발생했습니다.')
    }
  }

  const handleClose = () => {
    reset()
    onClose()
  }

  const handleSubmit = () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('올바른 이메일 형식을 입력해주세요.')
      return
    }
    if (emailStatus !== 'available') {
      setError('이메일 중복확인을 먼저 해주세요.')
      return
    }
    if (password.length < 8) {
      setError('비밀번호는 8자 이상이어야 합니다.')
      return
    }
    if (!name.trim()) {
      setError('이름을 입력해주세요.')
      return
    }
    setError('')
    createMut.mutate(
      {
        email,
        password,
        name,
        phone: phone.replace(/\D/g, '') || undefined,
        role,
      },
      { onSuccess: handleClose },
    )
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="직원 추가"
      size="sm"
      footer={
        <>
          <button className={styles.closeBtn} onClick={handleClose}>
            취소
          </button>
          <button
            className={styles.createBtn}
            onClick={handleSubmit}
            disabled={createMut.isPending}
          >
            {createMut.isPending ? '생성 중...' : '추가'}
          </button>
        </>
      }
    >
      <div className={styles.content}>
        <p className={styles.desc}>
          이메일과 초기 비밀번호를 직접 정해서 계정을 바로 만들어요. 만든 뒤 직원에게
          전달해주세요.
        </p>

        <div className={styles.field}>
          <label className={styles.label}>이메일 <span className={styles.required}>*</span></label>
          <div className={styles.emailRow}>
            <input
              className={styles.input}
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setEmailStatus('idle')
              }}
              onKeyDown={(e) => e.key === 'Enter' && handleCheckEmail()}
              placeholder="staff@example.com"
              autoFocus
            />
            <button
              type="button"
              className={styles.checkBtn}
              onClick={handleCheckEmail}
              disabled={emailStatus === 'checking'}
            >
              {emailStatus === 'checking' ? '확인 중' : '중복확인'}
            </button>
          </div>
          {emailStatus === 'available' && (
            <p className={styles.matchOk}>✓ 사용 가능한 이메일입니다.</p>
          )}
          {emailStatus === 'taken' && (
            <p className={styles.matchErr}>✗ 이미 사용 중인 이메일입니다.</p>
          )}
        </div>

        <div className={styles.field}>
          <label className={styles.label}>비밀번호 <span className={styles.required}>*</span></label>
          <input
            className={styles.input}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="8자 이상"
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label}>이름 <span className={styles.required}>*</span></label>
          <input
            className={styles.input}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="이름을 입력하세요."
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label}>연락처 (선택)</label>
          <input
            className={styles.input}
            type="tel"
            value={phone}
            onChange={(e) => setPhone(formatPhoneNumber(e.target.value))}
            placeholder="010-1234-5678"
            onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label}>역할</label>
          <div className={styles.roleGroup}>
            <button
              className={`${styles.roleBtn} ${role === 'STAFF' ? styles.roleBtnActive : ''}`}
              onClick={() => setRole('STAFF')}
              type="button"
            >
              Staff
            </button>
            <button
              className={`${styles.roleBtn} ${role === 'MANAGER' ? styles.roleBtnActive : ''}`}
              onClick={() => setRole('MANAGER')}
              type="button"
            >
              Manager
            </button>
          </div>
        </div>

        {error && <p className={styles.error}>{error}</p>}
      </div>
    </Modal>
  )
}
