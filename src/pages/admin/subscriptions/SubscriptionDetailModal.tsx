import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import SearchSelectField from '../../../components/ui/searchSelect/SearchSelectField.tsx'
import { usePlans } from '../../../features/admin/plans/api/usePlans.ts'
import {
  useSubscriptionHistories,
  useUpdateSubscription,
} from '../../../features/admin/subscriptions/api/useSubscriptions.ts'
import type { Subscription, SubscriptionStatus } from '../../../features/admin/subscriptions/types.ts'
import { toast } from '../../../store/toastStore.ts'
import styles from './SubscriptionDetailModal.module.css'

interface Props {
  isOpen: boolean
  onClose: () => void
  subscription: Subscription | null
  onSaved: () => void
}

type Tab = 'info' | 'history' | 'credits'

const STATUS_SELECT_OPTIONS = [
  { id: 'trialing', name: '체험중' },
  { id: 'active', name: '활성' },
  { id: 'paused', name: '일시정지' },
  { id: 'cancelled', name: '해지' },
]

const statusVariant: Record<SubscriptionStatus, 'success' | 'neutral' | 'info' | 'danger'> = {
  trialing: 'info',
  active: 'success',
  paused: 'neutral',
  cancelled: 'danger',
}

function formatDate(date?: string) {
  if (!date) return '-'
  return new Date(date).toLocaleDateString('ko-KR')
}

function toDateInput(date?: string) {
  if (!date) return ''
  return new Date(date).toISOString().slice(0, 10)
}

export default function SubscriptionDetailModal({ isOpen, onClose, subscription, onSaved }: Props) {
  const [activeTab, setActiveTab] = useState<Tab>('info')
  const [form, setForm] = useState({
    plan_id: '',
    status: 'active' as SubscriptionStatus,
    current_period_start: '',
    current_period_end: '',
    cancelled_at: '',
    reason: '',
  })

  const { data: plansData } = usePlans(0, 100, undefined, true)
  const plans = plansData?.items ?? []

  const { data: histories, isLoading: historiesLoading } = useSubscriptionHistories(
    activeTab === 'history' && subscription ? subscription.subscription_id : null
  )

  const updateMut = useUpdateSubscription()

  const [prevSubscription, setPrevSubscription] = useState(subscription)
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)
  if (subscription !== prevSubscription || isOpen !== prevIsOpen) {
    setPrevSubscription(subscription)
    setPrevIsOpen(isOpen)
    if (subscription) {
      setForm({
        plan_id: subscription.plan_id,
        status: subscription.status,
        current_period_start: toDateInput(subscription.current_period_start),
        current_period_end: toDateInput(subscription.current_period_end),
        cancelled_at: toDateInput(subscription.cancelled_at),
        reason: '',
      })
    }
    setActiveTab('info')
  }

  const handleSave = () => {
    if (!subscription) return
    updateMut.mutate(
      {
        id: subscription.subscription_id,
        patch: {
          plan_id: form.plan_id,
          status: form.status,
          current_period_start: form.current_period_start || undefined,
          current_period_end: form.current_period_end || undefined,
          cancelled_at: form.cancelled_at || undefined,
          reason: form.reason || undefined,
        },
      },
      {
        onSuccess: () => {
          toast.success('구독 정보가 수정됐어요')
          onSaved()
        },
        onError: () => toast.error('저장에 실패했어요'),
      }
    )
  }

  if (!subscription) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={subscription.shop_name}
      size="md"
      footer={
        activeTab === 'info' ? (
          <>
            <button className={styles.cancelBtn} onClick={onClose}>닫기</button>
            <button
              className={styles.saveBtn}
              onClick={handleSave}
              disabled={updateMut.isPending}
            >
              {updateMut.isPending ? '저장 중...' : '저장'}
            </button>
          </>
        ) : (
          <button className={styles.cancelBtn} onClick={onClose}>닫기</button>
        )
      }
    >
      <div className={styles.tabs}>
        {([
          { key: 'info', label: '구독 정보' },
          { key: 'history', label: '구독 이력' },
          { key: 'credits', label: '크레딧' },
        ] as const).map((t) => (
          <button
            key={t.key}
            className={`${styles.tab} ${activeTab === t.key ? styles.tabActive : ''}`}
            onClick={() => setActiveTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 구독 정보 */}
      {activeTab === 'info' && (
        <div className={styles.form}>
          <SearchSelectField
            label="플랜"
            value={form.plan_id}
            searchable={false}
            options={plans.map((p) => ({ id: p.id, name: p.name }))}
            onSelect={(id) => setForm({ ...form, plan_id: id })}
          />

          <SearchSelectField
            label="구독 상태"
            value={form.status}
            searchable={false}
            options={STATUS_SELECT_OPTIONS}
            onSelect={(id) => setForm({ ...form, status: id as SubscriptionStatus })}
            renderOption={(o) => (
              <StatusBadge label={o.name} variant={statusVariant[o.id as SubscriptionStatus]} />
            )}
          />

          <div className={styles.row2}>
            <div className={styles.field}>
              <label className={styles.label}>구독 시작일</label>
              <input
                className={styles.input}
                type="date"
                value={form.current_period_start}
                onChange={(e) => setForm({ ...form, current_period_start: e.target.value })}
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>구독 만료일</label>
              <input
                className={styles.input}
                type="date"
                value={form.current_period_end}
                onChange={(e) => setForm({ ...form, current_period_end: e.target.value })}
              />
            </div>
          </div>

          {subscription.trial_ends_at && (
            <div className={styles.field}>
              <label className={styles.label}>체험 만료일</label>
              <input
                className={styles.input}
                type="text"
                value={formatDate(subscription.trial_ends_at)}
                disabled
              />
            </div>
          )}

          {form.status === 'cancelled' && (
            <div className={styles.field}>
              <label className={styles.label}>해지일</label>
              <input
                className={styles.input}
                type="date"
                value={form.cancelled_at}
                onChange={(e) => setForm({ ...form, cancelled_at: e.target.value })}
              />
            </div>
          )}

          <div className={styles.field}>
            <label className={styles.label}>변경 사유 (선택)</label>
            <input
              className={styles.input}
              type="text"
              placeholder="변경 이유를 입력하세요"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
            />
          </div>
        </div>
      )}

      {/* 구독 이력 */}
      {activeTab === 'history' && (
        <div className={styles.historyList}>
          {historiesLoading ? (
            <div className={styles.historyLoader}><Spinner /></div>
          ) : !histories || histories.length === 0 ? (
            <p className={styles.empty}>변경 이력이 없습니다</p>
          ) : (
            histories.map((h) => (
              <div key={h.id} className={styles.historyItem}>
                <div className={styles.historyMeta}>
                  <span className={styles.historyDate}>{formatDate(h.created_at)}</span>
                  {h.reason && <span className={styles.historyReason}>{h.reason}</span>}
                </div>
                <div className={styles.historyChanges}>
                  {h.previous_plan_name !== h.new_plan_name && h.new_plan_name && (
                    <div className={styles.historyChange}>
                      <span className={styles.historyChangeLabel}>플랜</span>
                      <span className={styles.historyFrom}>{h.previous_plan_name ?? '-'}</span>
                      <span className={styles.historyArrow}>→</span>
                      <span className={styles.historyTo}>{h.new_plan_name}</span>
                    </div>
                  )}
                  {h.previous_status !== h.new_status && h.new_status && (
                    <div className={styles.historyChange}>
                      <span className={styles.historyChangeLabel}>상태</span>
                      <span className={styles.historyFrom}>{h.previous_status ?? '-'}</span>
                      <span className={styles.historyArrow}>→</span>
                      <span className={styles.historyTo}>{h.new_status}</span>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 크레딧 */}
      {activeTab === 'credits' && (
        <div className={styles.creditWrap}>
          <div className={styles.comingSoon}>
            <span className={styles.comingSoonIcon}>🚧</span>
            <p className={styles.comingSoonTitle}>SMS 크레딧 (v1.1 예정)</p>
            <p className={styles.comingSoonDesc}>
              충전식 SMS 크레딧 기능은 v1.1에서 제공될 예정입니다
            </p>
          </div>
        </div>
      )}
    </Modal>
  )
}
