import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import type { CustomerSubscription, SubscriptionItemType } from '../../../features/subscriptions/types.ts'
import { formatPhoneNumber } from '../../../utils/format.ts'
import styles from './SubscriptionAdjustModal.module.css'

// 고객 상세 모달에서 열 때 고객 정보를 같이 표시하려고 붙임 — 정기구독 현황(매장 전체) 등
// 다른 곳에서 열 땐 없을 수 있어서 선택 필드
export type SubscriptionAdjustDetail = CustomerSubscription & {
  customer_name?: string
  customer_phone?: string
}

interface SubscriptionAdjustModalProps {
  isOpen: boolean
  onClose: () => void
  subscription: SubscriptionAdjustDetail | null
  onSaveExpiry: (subscriptionId: string, expiresAt: string) => Promise<unknown>
  onSaveItem: (itemId: string, remainingValue: number) => Promise<unknown>
}

const typeLabel: Record<SubscriptionItemType, string> = { AMOUNT: '금액형', COUNT: '횟수형' }
const cycleLabel: Record<string, string> = { WEEK: '주', MONTH: '월' }

function getTotal(item: { type: SubscriptionItemType; count_per_cycle?: number; amount_per_cycle?: number }): number {
  return item.type === 'AMOUNT' ? (item.amount_per_cycle ?? 0) : (item.count_per_cycle ?? 0)
}
function getRemaining(item: { type: SubscriptionItemType; remaining_count?: number; remaining_amount?: number }): number {
  return item.type === 'AMOUNT' ? (item.remaining_amount ?? 0) : (item.remaining_count ?? 0)
}
function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ko-KR')
}
function toDateInputValue(iso: string): string {
  const d = new Date(iso)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
function toNumberOrZero(raw: string): number {
  const digits = raw.replace(/\D/g, '')
  return digits === '' ? 0 : parseInt(digits, 10)
}

// 주기는 항목들이 공유한다고 가정하고(구독 하나에 항목마다 다른 주기를 쓰는 경우는 없음) 첫 항목
// 기준으로 계산 — 고객 상세 모달의 카드 목록에서 쓰는 것과 같은 계산(CustomerFormModal 참고)
function getCycleLabel(s: SubscriptionAdjustDetail): string {
  const unit = s.items[0]?.cycle_unit
  if (!unit) return '-'

  const purchased = new Date(s.purchased_at)
  const expires = new Date(s.expires_at)
  const now = new Date()

  let totalCycles: number
  let elapsedCycles: number

  if (unit === 'MONTH') {
    totalCycles =
      (expires.getFullYear() - purchased.getFullYear()) * 12 +
      (expires.getMonth() - purchased.getMonth())
    elapsedCycles =
      (now.getFullYear() - purchased.getFullYear()) * 12 +
      (now.getMonth() - purchased.getMonth()) +
      (now.getDate() >= purchased.getDate() ? 0 : -1)
  } else {
    const msPerWeek = 7 * 24 * 60 * 60 * 1000
    totalCycles = Math.round((expires.getTime() - purchased.getTime()) / msPerWeek)
    elapsedCycles = Math.floor((now.getTime() - purchased.getTime()) / msPerWeek)
  }

  totalCycles = Math.max(1, totalCycles)
  const currentCycle = s.is_expired ? totalCycles : Math.min(totalCycles, Math.max(1, elapsedCycles + 1))
  return `${currentCycle} / ${totalCycles}회차`
}

// 구독 하나(+그 안의 서비스별 항목들)를 한 모달에서 조정 — 유효기간은 구독 레벨, 남은 금액/횟수는
// 항목별이라 "저장" 한 번에 바뀐 값들만 골라서 여러 건을 한꺼번에 반영함
export default function SubscriptionAdjustModal({
  isOpen,
  onClose,
  subscription,
  onSaveExpiry,
  onSaveItem,
}: SubscriptionAdjustModalProps) {
  const [dateValue, setDateValue] = useState('')
  const [itemInputs, setItemInputs] = useState<Record<string, string>>({})

  const [prevSubscription, setPrevSubscription] = useState(subscription)
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)
  if (subscription !== prevSubscription || isOpen !== prevIsOpen) {
    setPrevSubscription(subscription)
    setPrevIsOpen(isOpen)
    if (subscription) {
      setDateValue(toDateInputValue(subscription.expires_at))
      setItemInputs(
        Object.fromEntries(subscription.items.map((i) => [i.item_id, String(getRemaining(i))]))
      )
    }
  }

  if (!subscription) return null

  // 여러 건(유효기간 + 항목별 잔여량)을 동시에 mutate()하면 각자 따로 캐시를 무효화/재조회하면서
  // 응답이 역전될 수 있어서(나중에 보낸 요청의 재조회가 먼저 끝난 요청의 재조회보다 먼저 와버리는
  // 경우) 순서대로 하나씩 끝내고 다음 걸 보냄 — 마지막 재조회가 항상 최신 상태를 반영하게
  const handleSave = async () => {
    const originalDateValue = toDateInputValue(subscription.expires_at)
    if (dateValue && dateValue !== originalDateValue) {
      const newExpiresAt = new Date(`${dateValue}T23:59:59`).toISOString()
      await onSaveExpiry(subscription.subscription_id, newExpiresAt)
    }
    for (const item of subscription.items) {
      const newValue = toNumberOrZero(itemInputs[item.item_id] ?? '0')
      if (newValue !== getRemaining(item)) {
        await onSaveItem(item.item_id, newValue)
      }
    }
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="정기구독 조정"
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
          {subscription.customer_name && (
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>고객</span>
              <span className={styles.infoValue}>{subscription.customer_name}</span>
            </div>
          )}
          {subscription.customer_phone && (
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>연락처</span>
              <span className={styles.infoValue}>{formatPhoneNumber(subscription.customer_phone)}</span>
            </div>
          )}
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>구독명</span>
            <span className={styles.infoValue}>{subscription.name}</span>
          </div>
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>구매일</span>
            <span className={styles.infoValue}>{formatDate(subscription.purchased_at)}</span>
          </div>
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>회차</span>
            <span className={styles.infoValue}>{getCycleLabel(subscription)}</span>
          </div>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>유효기간</label>
          <input
            className={styles.input}
            type="date"
            value={dateValue}
            onChange={(e) => setDateValue(e.target.value)}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label}>서비스별 항목</label>
          <div className={styles.itemList}>
            {subscription.items.map((item) => (
              <div key={item.item_id} className={styles.itemRow}>
                <div className={styles.itemTop}>
                  <span className={styles.itemName}>{item.service_name}</span>
                  <StatusBadge label={typeLabel[item.type]} variant={item.type === 'AMOUNT' ? 'info' : 'teal'} />
                  <StatusBadge label={cycleLabel[item.cycle_unit]} variant="neutral" />
                  {item.type === 'AMOUNT' && (
                    <StatusBadge
                      label={item.allow_rollover ? '이월형' : '비이월형'}
                      variant={item.allow_rollover ? 'success' : 'neutral'}
                    />
                  )}
                </div>
                <div className={styles.itemRemainingRow}>
                  <input
                    className={styles.itemInput}
                    type="text"
                    inputMode="numeric"
                    value={
                      item.type === 'AMOUNT'
                        ? Number(itemInputs[item.item_id] || '0').toLocaleString()
                        : (itemInputs[item.item_id] ?? '0')
                    }
                    onChange={(e) =>
                      setItemInputs((prev) => ({ ...prev, [item.item_id]: e.target.value.replace(/\D/g, '') }))
                    }
                  />
                  <span className={styles.itemTotal}>
                    / {getTotal(item).toLocaleString()}{item.type === 'AMOUNT' ? '원' : '회'}
                  </span>
                </div>
              </div>
            ))}
          </div>
          <span className={styles.helper}>주기당 지급량(위 "/" 뒤 숫자)을 넘겨도 돼요 — 직원이 직접 조정하는 값이에요.</span>
        </div>
      </div>
    </Modal>
  )
}
