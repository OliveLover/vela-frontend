import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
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
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState<Extract<ShopRole, 'MANAGER' | 'STAFF'>>('STAFF')
  const [error, setError] = useState('')

  const createMut = useCreateStaff(userId)

  const reset = () => {
    setEmail('')
    setPassword('')
    setName('')
    setPhone('')
    setRole('STAFF')
    setError('')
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
          <label className={styles.label}>이메일</label>
          <input
            className={styles.input}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="staff@example.com"
            autoFocus
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label}>비밀번호</label>
          <input
            className={styles.input}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="8자 이상"
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label}>이름</label>
          <input
            className={styles.input}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="홍길동"
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label}>전화번호 (선택)</label>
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
