import { useEffect, useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import type { Subscription } from '../../../features/admin/subscriptions/types.ts'
import { toast } from '../../../store/toastStore.ts'
import styles from './SubscriptionDetailModal.module.css'

interface SubscriptionDetailModalProps {
  isOpen: boolean
  onClose: () => void
  subscription: Subscription | null
}

type Tab = 'info' | 'payment' | 'credits'

const planOptions = ['Free', 'Basic', 'Pro', 'Enterprise']

const paymentStatusLabel: Record<string, string> = {
  success: '성공',
  failed: '실패',
  refunded: '환불',
}

const paymentStatusClass: Record<string, string> = {
  success: 'paySuccess',
  failed: 'payFailed',
  refunded: 'payRefunded',
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('ko-KR')
}

function formatAmount(amount: number) {
  return `₩${amount.toLocaleString()}`
}

export default function SubscriptionDetailModal({
  isOpen,
  onClose,
  subscription,
}: SubscriptionDetailModalProps) {
  const [activeTab, setActiveTab] = useState<Tab>('info')
  const [form, setForm] = useState({
    plan_name: '',
    status: '',
    current_period_start: '',
    current_period_end: '',
  })

  useEffect(() => {
    if (subscription) {
      setForm({
        plan_name: subscription.plan_name,
        status: subscription.status,
        current_period_start: subscription.current_period_start,
        current_period_end: subscription.current_period_end,
      })
    }
    setActiveTab('info')
  }, [subscription, isOpen])

  const handleSave = () => {
    // TODO: API 연동
    toast.success('구독 정보가 수정됐어요')
    onClose()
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
            <button className={styles.cancelBtn} onClick={onClose}>
              닫기
            </button>
            <button className={styles.saveBtn} onClick={handleSave}>
              저장
            </button>
          </>
        ) : (
          <button className={styles.cancelBtn} onClick={onClose}>
            닫기
          </button>
        )
      }
    >
      {/* 탭 */}
      <div className={styles.tabs}>
        <button
          className={`${styles.tab} ${activeTab === 'info' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('info')}
        >
          구독 정보
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'payment' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('payment')}
        >
          결제 내역
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'credits' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('credits')}
        >
          크레딧
        </button>
      </div>

      {/* 구독 정보 탭 */}
      {activeTab === 'info' && (
        <div className={styles.form}>
          <div className={styles.field}>
            <label className={styles.label}>플랜</label>
            <select
              className={styles.input}
              value={form.plan_name}
              onChange={(e) => setForm({ ...form, plan_name: e.target.value })}
            >
              {planOptions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>구독 상태</label>
            <select
              className={styles.input}
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="active">활성</option>
              <option value="inactive">비활성</option>
              <option value="trial">체험</option>
              <option value="cancelled">해지</option>
            </select>
          </div>

          <div className={styles.row2}>
            <div className={styles.field}>
              <label className={styles.label}>구독 시작일</label>
              <input
                className={styles.input}
                type="date"
                value={form.current_period_start}
                onChange={(e) =>
                  setForm({ ...form, current_period_start: e.target.value })
                }
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>구독 만료일</label>
              <input
                className={styles.input}
                type="date"
                value={form.current_period_end}
                onChange={(e) =>
                  setForm({ ...form, current_period_end: e.target.value })
                }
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

          {subscription.cancelled_at && (
            <div className={styles.field}>
              <label className={styles.label}>해지일</label>
              <input
                className={styles.input}
                type="text"
                value={formatDate(subscription.cancelled_at)}
                disabled
              />
            </div>
          )}
        </div>
      )}

      {/* 결제 내역 탭 */}
      {activeTab === 'payment' && (
        <div className={styles.paymentList}>
          {subscription.payment_histories.length === 0 ? (
            <p className={styles.empty}>결제 내역이 없습니다</p>
          ) : (
            subscription.payment_histories.map((pay) => (
              <div key={pay.payment_id} className={styles.paymentItem}>
                <div className={styles.paymentLeft}>
                  <span className={styles.paymentDesc}>{pay.description}</span>
                  <span className={styles.paymentDate}>
                    {formatDate(pay.paid_at)}
                  </span>
                </div>
                <div className={styles.paymentRight}>
                  <span className={styles.paymentAmount}>
                    {formatAmount(pay.amount)}
                  </span>
                  <span className={styles[paymentStatusClass[pay.status]]}>
                    {paymentStatusLabel[pay.status]}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 크레딧 탭 */}
      {activeTab === 'credits' && (
        <div className={styles.creditWrap}>
          <div className={styles.comingSoon}>
            <span className={styles.comingSoonIcon}>🚧</span>
            <p className={styles.comingSoonTitle}>SMS 크레딧 (v1.1 예정)</p>
            <p className={styles.comingSoonDesc}>
              충전식 SMS 크레딧 기능은 v1.1에서 제공될 예정입니다
            </p>
          </div>
          <div className={styles.creditPreview}>
            <div className={styles.creditRow}>
              <span className={styles.creditLabel}>이번 달 SMS 사용</span>
              <span className={styles.creditValue}>
                {subscription.sms_used}건
              </span>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
