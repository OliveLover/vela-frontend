import { useState } from 'react'
import { MdCheck, MdCreditCard, MdDownload, MdEdit } from 'react-icons/md'
import styles from './SubscriptionPage.module.css'

type PlanId = 'free' | 'basic' | 'pro' | 'enterprise'

interface Plan {
  id: PlanId
  name: string
  price: number
  staffLimit: number | null
  photoLimit: number | null
  description: string
  features: string[]
}

interface Invoice {
  invoice_id: string
  date: string
  plan: string
  amount: number
  status: 'paid' | 'failed' | 'refunded'
}

const PLANS: Plan[] = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    staffLimit: 2,
    photoLimit: null,
    description: '소규모 개인 매장',
    features: ['스태프 2명', '예약 관리', '고객 관리', '기본 매출 통계'],
  },
  {
    id: 'basic',
    name: 'Basic',
    price: 29000,
    staffLimit: 10,
    photoLimit: null,
    description: '성장하는 매장',
    features: [
      '스태프 10명',
      '예약 관리',
      '고객 관리',
      '매출 통계',
      '서비스 관리',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 59000,
    staffLimit: 50,
    photoLimit: 3,
    description: '전문 미용/네일 살롱',
    features: [
      '스태프 50명',
      '예약 관리',
      '고객 관리',
      '매출 통계',
      '시술 사진 3장',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 99000,
    staffLimit: null,
    photoLimit: 7,
    description: '대형 프랜차이즈',
    features: [
      '스태프 무제한',
      '예약 관리',
      '고객 관리',
      '매출 통계',
      '시술 사진 7장',
      '전담 지원',
    ],
  },
]

const dummyInvoices: Invoice[] = [
  {
    invoice_id: 'inv-001',
    date: '2026-05-01',
    plan: 'Pro',
    amount: 59000,
    status: 'paid',
  },
  {
    invoice_id: 'inv-002',
    date: '2026-04-01',
    plan: 'Pro',
    amount: 59000,
    status: 'paid',
  },
  {
    invoice_id: 'inv-003',
    date: '2026-03-01',
    plan: 'Basic',
    amount: 29000,
    status: 'paid',
  },
  {
    invoice_id: 'inv-004',
    date: '2026-02-01',
    plan: 'Basic',
    amount: 29000,
    status: 'paid',
  },
]

const statusLabel: Record<Invoice['status'], string> = {
  paid: '결제완료',
  failed: '결제실패',
  refunded: '환불',
}

function formatPrice(amount: number) {
  if (amount === 0) return '무료'
  return `₩${amount.toLocaleString()}`
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

export default function SubscriptionPage() {
  const [currentPlan] = useState<PlanId>('pro')
  const [selectedPlan, setSelectedPlan] = useState<PlanId | null>(null)
  const [showPlanModal, setShowPlanModal] = useState(false)
  const [editingBizInfo, setEditingBizInfo] = useState(false)
  const [bizInfo, setBizInfo] = useState({
    registration_number: '123-45-67890',
    company_name: '뷰티살롱 베라',
  })

  const current = PLANS.find((p) => p.id === currentPlan)!
  const nextBillingDate = '2026-06-01'

  const handlePlanSelect = (planId: PlanId) => {
    if (planId === currentPlan) return
    setSelectedPlan(planId)
    setShowPlanModal(true)
  }

  const handleDownloadInvoice = (invoice: Invoice) => {
    // TODO: API 연동 — PDF 다운로드
    alert(`${invoice.invoice_id} 인보이스 다운로드`)
  }

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>구독 관리</h1>
          <p className={styles.subtitle}>플랜과 결제를 관리합니다</p>
        </div>
      </div>

      {/* ─── 현재 구독 현황 ──────────────────────── */}
      <div className={styles.currentPlanCard}>
        <div className={styles.currentPlanLeft}>
          <div className={styles.currentPlanBadge}>{current.name}</div>
          <div className={styles.currentPlanInfo}>
            <span className={styles.currentPlanName}>
              {current.name} 플랜 이용 중
            </span>
            <span className={styles.currentPlanDesc}>
              {current.description}
            </span>
            <span className={styles.billingNext}>
              만료일 : {formatDate('2026-06-01')}
            </span>
          </div>
        </div>
        <div className={styles.currentPlanRight}>
          {current.price > 0 && (
            <div className={styles.billingInfo}>
              <span className={styles.billingAmount}>
                {formatPrice(current.price)}
                <span className={styles.billingPeriod}>/월</span>
              </span>
              <span className={styles.billingNext}>
                다음 결제일 {formatDate(nextBillingDate)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ─── 플랜 선택 ───────────────────────────── */}
      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTitle}>플랜 변경</span>
        </div>
        <div className={styles.planGrid}>
          {PLANS.map((plan) => {
            const isCurrent = plan.id === currentPlan
            return (
              <div
                key={plan.id}
                className={`${styles.planCard} ${isCurrent ? styles.planCardCurrent : ''}`}
                onClick={() => handlePlanSelect(plan.id)}
              >
                {isCurrent && (
                  <div className={styles.currentBadge}>현재 플랜</div>
                )}
                <div className={styles.planName}>{plan.name}</div>
                <div className={styles.planPrice}>
                  {formatPrice(plan.price)}
                  {plan.price > 0 && (
                    <span className={styles.planPeriod}>/월</span>
                  )}
                </div>
                <div className={styles.planDesc}>{plan.description}</div>
                <ul className={styles.planFeatures}>
                  {plan.features.map((f, i) => (
                    <li key={i} className={styles.planFeature}>
                      <MdCheck size={14} className={styles.featureCheck} />
                      {f}
                    </li>
                  ))}
                </ul>
                <button
                  className={`${styles.planSelectBtn} ${isCurrent ? styles.planSelectBtnCurrent : ''}`}
                  disabled={isCurrent}
                >
                  {isCurrent ? '현재 플랜' : '선택'}
                </button>
              </div>
            )
          })}
        </div>
      </div>

      {/* ─── 결제 수단 ───────────────────────────── */}
      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTitle}>결제 수단</span>
          <button className={styles.editBtn}>
            <MdEdit size={14} />
            변경
          </button>
        </div>
        <div className={styles.cardInfo}>
          <MdCreditCard size={24} className={styles.cardIcon} />
          <div className={styles.cardDetail}>
            <span className={styles.cardName}>신한카드</span>
            <span className={styles.cardNumber}>•••• •••• •••• 1234</span>
          </div>
          <span className={styles.cardExpiry}>유효기간 12/27</span>
        </div>
      </div>

      {/* ─── 사업자 정보 (인보이스용) ────────────── */}
      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTitle}>인보이스 사업자 정보</span>
          <a href="/owner/settings" className={styles.settingsLink}>
            설정에서 변경
          </a>
        </div>
        <div className={styles.bizInfoBody}>
          <div className={styles.row2}>
            <div className={styles.field}>
              <label className={styles.label}>사업자등록번호</label>
              <p className={styles.value}>
                {bizInfo.registration_number || '-'}
              </p>
            </div>
            <div className={styles.field}>
              <label className={styles.label}>상호명</label>
              <p className={styles.value}>{bizInfo.company_name || '-'}</p>
            </div>
          </div>
        </div>
      </div>

      {/* ─── 결제 내역 ───────────────────────────── */}
      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTitle}>결제 내역</span>
        </div>
        <div className={styles.invoiceList}>
          {dummyInvoices.length === 0 ? (
            <p className={styles.empty}>결제 내역이 없습니다</p>
          ) : (
            dummyInvoices.map((inv) => (
              <div key={inv.invoice_id} className={styles.invoiceItem}>
                <div className={styles.invoiceLeft}>
                  <span className={styles.invoiceDate}>
                    {formatDate(inv.date)}
                  </span>
                  <span className={styles.invoicePlan}>{inv.plan} 플랜</span>
                </div>
                <div className={styles.invoiceRight}>
                  <span className={styles.invoiceAmount}>
                    {formatPrice(inv.amount)}
                  </span>
                  <span
                    className={`${styles.invoiceStatus} ${styles[`status_${inv.status}`]}`}
                  >
                    {statusLabel[inv.status]}
                  </span>
                  <button
                    className={styles.downloadBtn}
                    onClick={() => handleDownloadInvoice(inv)}
                    title="인보이스 다운로드"
                  >
                    <MdDownload size={16} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 플랜 변경 확인 모달 */}
      {showPlanModal && selectedPlan && (
        <div
          className={styles.modalOverlay}
          onClick={() => setShowPlanModal(false)}
        >
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h3 className={styles.modalTitle}>플랜 변경</h3>
            <p className={styles.modalDesc}>
              <strong>{current.name}</strong> →{' '}
              <strong>{PLANS.find((p) => p.id === selectedPlan)?.name}</strong>{' '}
              플랜으로 변경하시겠습니까?
            </p>
            {selectedPlan !== 'free' && (
              <p className={styles.modalNote}>
                변경 즉시{' '}
                {formatPrice(
                  PLANS.find((p) => p.id === selectedPlan)?.price ?? 0
                )}
                /월이 청구됩니다
              </p>
            )}
            <div className={styles.modalFooter}>
              <button
                className={styles.cancelBtn}
                onClick={() => setShowPlanModal(false)}
              >
                취소
              </button>
              <button
                className={styles.saveBtn}
                onClick={() => setShowPlanModal(false)}
              >
                변경 확인
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
