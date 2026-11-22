import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import type { CustomerMembershipOverview, MembershipType } from '../../../features/memberships/types.ts'
import { formatPhoneNumber } from '../../../utils/format.ts'
import styles from './MembershipDetailModal.module.css'

interface MembershipDetailModalProps {
  isOpen: boolean
  onClose: () => void
  membership: CustomerMembershipOverview | null
  onSave: (membershipId: string, expiresAt: string | null, remainingValue: number) => void
}

const typeLabel: Record<MembershipType, string> = { AMOUNT: '금액형', COUNT: '횟수형' }

function getTotalValue(m: CustomerMembershipOverview): number {
  return m.type === 'AMOUNT' ? (m.total_amount ?? 0) : (m.total_count ?? 0)
}
function getRemainingValue(m: CustomerMembershipOverview): number {
  return m.type === 'AMOUNT' ? (m.remaining_amount ?? 0) : (m.remaining_count ?? 0)
}
function toNumberOrZero(raw: string): number {
  const digits = raw.replace(/\D/g, '')
  return digits === '' ? 0 : parseInt(digits, 10)
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ko-KR')
}

// expires_at(ISO)을 <input type="date"> 값(YYYY-MM-DD, 로컬 기준)으로
function toDateInputValue(iso?: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export default function MembershipDetailModal({
  isOpen,
  onClose,
  membership,
  onSave,
}: MembershipDetailModalProps) {
  const [unlimited, setUnlimited] = useState(false)
  const [dateValue, setDateValue] = useState('')
  const [remainingInput, setRemainingInput] = useState('0')

  const [prevMembership, setPrevMembership] = useState(membership)
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)
  if (membership !== prevMembership || isOpen !== prevIsOpen) {
    setPrevMembership(membership)
    setPrevIsOpen(isOpen)
    if (membership) {
      setUnlimited(!membership.expires_at)
      setDateValue(toDateInputValue(membership.expires_at))
      setRemainingInput(String(getRemainingValue(membership)))
    }
  }

  if (!membership) return null

  const handleSave = () => {
    // 선택한 날짜 끝(23:59:59)까지는 유효하게 — 자정 기준으로 하면 그날 당일에 바로 만료된 것처럼 보임
    const expiresAt = unlimited ? null : (dateValue ? new Date(`${dateValue}T23:59:59`).toISOString() : null)
    onSave(membership.membership_id, expiresAt, toNumberOrZero(remainingInput))
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="회원권 상세"
      size="sm"
      footer={
        <>
          <button className={styles.cancelBtn} onClick={onClose}>
            취소
          </button>
          <button className={styles.saveBtn} onClick={handleSave}>
            저장
          </button>
        </>
      }
    >
      <div className={styles.form}>
        <div className={styles.infoBox}>
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>고객</span>
            <span className={styles.infoValue}>{membership.customer_name}</span>
          </div>
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>연락처</span>
            <span className={styles.infoValue}>{formatPhoneNumber(membership.customer_phone)}</span>
          </div>
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>회원권</span>
            <span className={styles.infoValue}>{membership.name}</span>
          </div>
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>타입</span>
            <StatusBadge label={typeLabel[membership.type]} variant={membership.type === 'AMOUNT' ? 'info' : 'teal'} />
          </div>
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>구매일</span>
            <span className={styles.infoValue}>{formatDate(membership.purchased_at)}</span>
          </div>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>남은 {membership.type === 'AMOUNT' ? '금액' : '횟수'}</label>
          <div className={styles.remainingRow}>
            <input
              className={styles.input}
              type="text"
              inputMode="numeric"
              value={membership.type === 'AMOUNT' ? Number(remainingInput || '0').toLocaleString() : remainingInput}
              onChange={(e) => setRemainingInput(e.target.value.replace(/\D/g, ''))}
            />
            <span className={styles.remainingTotal}>
              / {getTotalValue(membership).toLocaleString()}{membership.type === 'AMOUNT' ? '원' : '회'}
            </span>
          </div>
          <span className={styles.helper}>원래 충전량(총 {getTotalValue(membership).toLocaleString()}{membership.type === 'AMOUNT' ? '원' : '회'})을 넘겨도 돼요 — 직원이 직접 조정하는 값이에요.</span>
        </div>

        <div className={styles.toggleRow}>
          <span className={styles.label}>무기한</span>
          <button
            className={`${styles.toggle} ${unlimited ? styles.toggleOn : ''}`}
            onClick={() => setUnlimited((v) => !v)}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label}>유효기간</label>
          <input
            className={styles.input}
            type="date"
            value={dateValue}
            disabled={unlimited}
            onChange={(e) => setDateValue(e.target.value)}
          />
        </div>
      </div>
    </Modal>
  )
}
