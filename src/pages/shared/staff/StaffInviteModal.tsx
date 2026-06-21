import { useState } from 'react'
import { MdCheck, MdContentCopy } from 'react-icons/md'
import Modal from '../../../components/ui/modal/Modal.tsx'
import { useCreateInvite } from '../../../features/staff/api/useStaff.ts'
import type { CreateInviteRequest } from '../../../features/staff/types.ts'
import styles from './StaffInviteModal.module.css'

interface StaffInviteModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function StaffInviteModal({ isOpen, onClose }: StaffInviteModalProps) {
  const [role, setRole] = useState<CreateInviteRequest['role']>('STAFF')
  const [inviteUrl, setInviteUrl] = useState('')
  const [copied, setCopied] = useState(false)

  const createMut = useCreateInvite()

  const handleCreate = () => {
    createMut.mutate(
      { role },
      {
        onSuccess: (data) => {
          setInviteUrl(data.invite_url ?? `${window.location.origin}/invite/${data.token}`)
        },
      },
    )
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(inviteUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleClose = () => {
    setInviteUrl('')
    setCopied(false)
    setRole('STAFF')
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="초대 링크 생성"
      size="sm"
      footer={
        inviteUrl ? (
          <button className={styles.closeBtn} onClick={handleClose}>
            닫기
          </button>
        ) : (
          <>
            <button className={styles.closeBtn} onClick={handleClose}>
              취소
            </button>
            <button
              className={styles.createBtn}
              onClick={handleCreate}
              disabled={createMut.isPending}
            >
              {createMut.isPending ? '생성 중...' : '링크 생성'}
            </button>
          </>
        )
      }
    >
      <div className={styles.content}>
        {!inviteUrl ? (
          <>
            <p className={styles.desc}>
              초대할 스태프의 역할을 선택하고 링크를 생성하세요. 링크를 통해 가입하면 승인 대기
              목록에 추가됩니다.
            </p>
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
          </>
        ) : (
          <>
            <p className={styles.desc}>
              아래 링크를 스태프에게 공유하세요. 링크는 7일간 유효합니다.
            </p>
            <div className={styles.linkBox}>
              <span className={styles.linkText}>{inviteUrl}</span>
              <button className={styles.copyBtn} onClick={handleCopy}>
                {copied ? <MdCheck size={18} /> : <MdContentCopy size={18} />}
              </button>
            </div>
            {copied && <p className={styles.copiedMsg}>클립보드에 복사됐어요!</p>}
          </>
        )}
      </div>
    </Modal>
  )
}
