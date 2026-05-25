import { useEffect, useState } from 'react'
import Modal from '../../../components/ui/Modal.tsx'
import { toast } from '../../../store/toastStore.ts'
import styles from './UserFormModal.module.css'
import type { User } from './UsersPage.tsx'

interface UserFormModalProps {
  isOpen: boolean
  onClose: () => void
  user: User | null
  onSave: (data: Omit<User, 'user_id' | 'created_at'>) => void
}

const defaultForm = {
  name: '',
  email: '',
  phone: '',
  role: 'BRAND_OWNER' as User['role'],
  login_type: 'EMAIL' as User['login_type'],
  brand_name: '',
  shop_name: '',
  is_active: true,
}

export default function UserFormModal({
  isOpen,
  onClose,
  user,
  onSave,
}: UserFormModalProps) {
  const [form, setForm] = useState(defaultForm)

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        login_type: user.login_type,
        brand_name: user.brand_name ?? '',
        shop_name: user.shop_name ?? '',
        is_active: user.is_active,
      })
    } else {
      setForm(defaultForm)
    }
  }, [user, isOpen])

  const handleSubmit = () => {
    onSave(form)
  }

  const handleResetPassword = () => {
    // TODO: API 연동 시 POST /admin/users/:user_id/reset-password
    if (
      confirm(
        `${form.name}의 비밀번호를 초기화하시겠습니까?\n이메일로 임시 비밀번호가 발송됩니다.`
      )
    ) {
      toast.success('비밀번호 초기화 이메일이 발송됐어요')
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={user ? '사용자 수정' : '사용자 추가'}
      size="md"
      footer={
        <>
          {/* 수정 + 이메일 로그인일 때만 비밀번호 초기화 */}
          {user && user.login_type === 'EMAIL' && (
            <button className={styles.resetBtn} onClick={handleResetPassword}>
              비밀번호 초기화
            </button>
          )}
          <div style={{ flex: 1 }} />
          <button className={styles.cancelBtn} onClick={onClose}>
            취소
          </button>
          <button className={styles.saveBtn} onClick={handleSubmit}>
            저장
          </button>
        </>
      }
    >
      <div className={styles.form}>
        <div className={styles.row2}>
          <div className={styles.field}>
            <label className={styles.label}>이름</label>
            <input
              className={styles.input}
              type="text"
              placeholder="홍길동"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>전화번호</label>
            <input
              className={styles.input}
              type="tel"
              placeholder="010-0000-0000"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>이메일</label>
          <input
            className={styles.input}
            type="email"
            placeholder="example@email.com"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            disabled={!!user}
          />
          {user && (
            <span className={styles.hint}>이메일은 변경할 수 없습니다</span>
          )}
        </div>

        <div className={styles.row2}>
          <div className={styles.field}>
            <label className={styles.label}>역할</label>
            <select
              className={styles.input}
              value={form.role}
              onChange={(e) =>
                setForm({ ...form, role: e.target.value as User['role'] })
              }
            >
              <option value="BRAND_OWNER">관리자</option>
              <option value="MANAGER">매니저</option>
              <option value="STAFF">스태프</option>
            </select>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>로그인 유형</label>
            <input
              className={styles.input}
              type="text"
              value={user ? form.login_type : 'EMAIL'}
              disabled
            />
          </div>
        </div>

        {/* 수정 시 브랜드/샵 읽기 전용 */}
        {user && (
          <div className={styles.row2}>
            <div className={styles.field}>
              <label className={styles.label}>브랜드</label>
              <input
                className={styles.input}
                type="text"
                value={form.brand_name || '-'}
                disabled
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>샵</label>
              <input
                className={styles.input}
                type="text"
                value={form.shop_name || '-'}
                disabled
              />
            </div>
          </div>
        )}

        <div className={styles.toggleRow}>
          <span className={styles.label}>활성화</span>
          <button
            className={`${styles.toggle} ${form.is_active ? styles.toggleOn : ''}`}
            onClick={() => setForm({ ...form, is_active: !form.is_active })}
          />
        </div>
      </div>
    </Modal>
  )
}
