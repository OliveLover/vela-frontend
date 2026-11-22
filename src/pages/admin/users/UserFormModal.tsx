import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import SearchSelectField from '../../../components/ui/searchSelect/SearchSelectField.tsx'
import type { AdminUserRole, User } from '../../../features/admin/users/types.ts'
import { useUpdateUserRole, useUpdateUserStatus } from '../../../features/admin/users/api/useUsers.ts'
import { toast } from '../../../store/toastStore.ts'
import { formatPhoneNumber } from '../../../utils/format.ts'
import { roleLabel } from '../../../utils/roleLabel.ts'
import styles from './UserFormModal.module.css'

interface UserFormModalProps {
  isOpen: boolean
  onClose: () => void
  user: User | null
}

const providerLabel: Record<string, string> = {
  EMAIL: '이메일',
  GOOGLE: 'Google',
  KAKAO: 'Kakao',
}

const ROLE_SELECT_OPTIONS = [
  { id: 'OWNER', name: roleLabel.OWNER },
  { id: 'SUPER_ADMIN', name: roleLabel.SUPER_ADMIN },
]

const roleVariant: Record<string, 'info' | 'warning'> = {
  OWNER: 'info',
  SUPER_ADMIN: 'warning',
}

export default function UserFormModal({ isOpen, onClose, user }: UserFormModalProps) {
  const [role, setRole] = useState<AdminUserRole>('OWNER')
  const [isActive, setIsActive] = useState(true)
  const updateRole = useUpdateUserRole()
  const updateStatus = useUpdateUserStatus()

  const [prevUser, setPrevUser] = useState(user)
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)
  if (user !== prevUser || isOpen !== prevIsOpen) {
    setPrevUser(user)
    setPrevIsOpen(isOpen)
    if (user) {
      setRole(user.role)
      setIsActive(user.is_active)
    }
  }

  const handleSave = async () => {
    if (!user) return
    try {
      const promises: Promise<unknown>[] = []
      if (role !== user.role) {
        promises.push(updateRole.mutateAsync({ id: user.id, role }))
      }
      if (isActive !== user.is_active) {
        promises.push(updateStatus.mutateAsync({ id: user.id, isActive }))
      }
      await Promise.all(promises)
      toast.success('저장됐어요')
      onClose()
    } catch {
      toast.error('저장에 실패했어요')
    }
  }

  const isPending = updateRole.isPending || updateStatus.isPending

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="사용자 상세"
      size="md"
      footer={
        <>
          <button className={styles.cancelBtn} onClick={onClose}>
            취소
          </button>
          <button className={styles.saveBtn} onClick={handleSave} disabled={isPending}>
            {isPending ? '저장 중...' : '저장'}
          </button>
        </>
      }
    >
      <div className={styles.form}>
        <div className={styles.row2}>
          <div className={styles.field}>
            <label className={styles.label}>이름</label>
            <input className={styles.input} type="text" value={user?.name ?? ''} disabled />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>연락처</label>
            <input className={styles.input} type="text" value={user?.phone ? formatPhoneNumber(user.phone) : '-'} disabled />
          </div>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>이메일</label>
          <input className={styles.input} type="email" value={user?.email ?? ''} disabled />
        </div>

        <div className={styles.row2}>
          <SearchSelectField
            label="역할"
            value={role}
            searchable={false}
            options={ROLE_SELECT_OPTIONS}
            onSelect={(id) => setRole(id as AdminUserRole)}
            renderOption={(o) => (
              <StatusBadge label={o.name} variant={roleVariant[o.id] ?? 'neutral'} />
            )}
          />

          <div className={styles.field}>
            <label className={styles.label}>로그인 유형</label>
            <input
              className={styles.input}
              type="text"
              value={providerLabel[user?.provider ?? ''] ?? user?.provider ?? ''}
              disabled
            />
          </div>
        </div>

        {user?.shops_info && (
          <div className={styles.field}>
            <label className={styles.label}>소속 매장</label>
            <input className={styles.input} type="text" value={user.shops_info} disabled />
          </div>
        )}

        <div className={styles.toggleRow}>
          <span className={styles.label}>활성화</span>
          <button
            className={`${styles.toggle} ${isActive ? styles.toggleOn : ''}`}
            onClick={() => setIsActive(!isActive)}
          />
        </div>
      </div>
    </Modal>
  )
}
