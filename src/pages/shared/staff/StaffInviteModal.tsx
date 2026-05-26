import { useState } from 'react'
import { MdCheck, MdContentCopy } from 'react-icons/md'
import Modal from '../../../components/ui/modal/Modal.tsx'
import styles from './StaffInviteModal.module.css'

interface StaffInviteModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function StaffInviteModal({
  isOpen,
  onClose,
}: StaffInviteModalProps) {
  const [copied, setCopied] = useState(false)
  // TODO: API 연동 시 실제 토큰 생성
  const inviteUrl = `https://vela.kr/invite?shop=SHOP123&token=xxxx-yyyy-zzzz`

  const handleCopy = () => {
    navigator.clipboard.writeText(inviteUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="초대 링크 생성"
      size="sm"
      footer={
        <button className={styles.closeBtn} onClick={onClose}>
          닫기
        </button>
      }
    >
      <div className={styles.content}>
        <p className={styles.desc}>
          아래 링크를 스태프에게 공유하세요. 링크를 통해 가입하면 승인 대기
          목록에 추가됩니다.
        </p>
        <div className={styles.linkBox}>
          <span className={styles.linkText}>{inviteUrl}</span>
          <button className={styles.copyBtn} onClick={handleCopy}>
            {copied ? <MdCheck size={18} /> : <MdContentCopy size={18} />}
          </button>
        </div>
        {copied && <p className={styles.copiedMsg}>클립보드에 복사됐어요!</p>}
      </div>
    </Modal>
  )
}
