import type { ColDef, GridReadyEvent } from 'ag-grid-community'
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import { useRef, useState } from 'react'
import { MdSearch } from 'react-icons/md'
import { useAgTheme } from '../../../utils/agTheme.ts'
import SubscriptionDetailModal from './SubscriptionDetailModal.tsx'
import styles from './SubscriptionsPage.module.css'

ModuleRegistry.registerModules([AllCommunityModule])

export type SubscriptionStatus = 'active' | 'inactive' | 'trial' | 'cancelled'

export interface PaymentHistory {
  payment_id: string
  amount: number
  status: 'success' | 'failed' | 'refunded'
  paid_at: string
  description: string
}

export interface Subscription {
  subscription_id: string
  shop_id: string
  shop_name: string
  plan_id: string
  plan_name: string
  status: SubscriptionStatus
  current_period_start: string
  current_period_end: string
  trial_ends_at?: string
  cancelled_at?: string
  sms_limit: number | null
  sms_used: number
  payment_histories: PaymentHistory[]
  created_at: string
}

const statusLabel: Record<SubscriptionStatus, string> = {
  active: '활성',
  inactive: '비활성',
  trial: '체험',
  cancelled: '해지',
}

const statusClass: Record<SubscriptionStatus, string> = {
  active: 'badgeActive',
  inactive: 'badgeInactive',
  trial: 'badgeTrial',
  cancelled: 'badgeCancelled',
}

const dummySubscriptions: Subscription[] = [
  {
    subscription_id: '1',
    shop_id: '1',
    shop_name: '헤어샵 강남',
    plan_id: '2',
    plan_name: 'Basic',
    status: 'active',
    current_period_start: '2025-05-01',
    current_period_end: '2025-06-01',
    sms_limit: null,
    sms_used: 142,
    payment_histories: [
      {
        payment_id: 'p1',
        amount: 29000,
        status: 'success',
        paid_at: '2025-05-01',
        description: 'Basic 월정액',
      },
      {
        payment_id: 'p2',
        amount: 29000,
        status: 'success',
        paid_at: '2025-04-01',
        description: 'Basic 월정액',
      },
    ],
    created_at: '2025-01-01',
  },
  {
    subscription_id: '2',
    shop_id: '2',
    shop_name: '뷰티살롱',
    plan_id: '3',
    plan_name: 'Pro',
    status: 'active',
    current_period_start: '2025-05-01',
    current_period_end: '2025-06-01',
    sms_limit: null,
    sms_used: 380,
    payment_histories: [
      {
        payment_id: 'p3',
        amount: 59000,
        status: 'success',
        paid_at: '2025-05-01',
        description: 'Pro 월정액',
      },
      {
        payment_id: 'p4',
        amount: 59000,
        status: 'failed',
        paid_at: '2025-04-01',
        description: 'Pro 월정액',
      },
    ],
    created_at: '2025-02-01',
  },
  {
    subscription_id: '3',
    shop_id: '3',
    shop_name: '네일아트',
    plan_id: '1',
    plan_name: 'Free',
    status: 'trial',
    current_period_start: '2025-05-01',
    current_period_end: '2025-05-31',
    trial_ends_at: '2025-05-31',
    sms_limit: 0,
    sms_used: 0,
    payment_histories: [],
    created_at: '2025-03-01',
  },
]

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('ko-KR')
}

export default function SubscriptionsPage() {
  const gridRef = useRef<AgGridReact>(null)
  const [subscriptions] = useState<Subscription[]>(dummySubscriptions)
  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [selectedSub, setSelectedSub] = useState<Subscription | null>(null)
  const agTheme = useAgTheme()

  const colDefs: ColDef<Subscription>[] = [
    { field: 'shop_name', headerName: '매장', flex: 2 },
    { field: 'plan_name', headerName: '플랜', flex: 1 },
    {
      field: 'status',
      headerName: '상태',
      width: 100,
      cellRenderer: (p: { value: SubscriptionStatus }) => (
        <span className={styles[statusClass[p.value]]}>
          {statusLabel[p.value]}
        </span>
      ),
    },
    {
      field: 'current_period_start',
      headerName: '구독 시작',
      flex: 1,
      valueFormatter: (p) => formatDate(p.value),
    },
    {
      field: 'current_period_end',
      headerName: '구독 만료',
      flex: 1,
      valueFormatter: (p) => formatDate(p.value),
    },
    {
      field: 'sms_used',
      headerName: 'SMS 사용',
      flex: 1,
      valueFormatter: (p) => `${p.value}건`,
    },
    {
      headerName: '',
      width: 80,
      resizable: false,
      cellRenderer: (p: { data: Subscription }) => (
        <button
          className={styles.detailBtn}
          onClick={() => {
            setSelectedSub(p.data)
            setDetailModalOpen(true)
          }}
        >
          <MdSearch size={16} />
        </button>
      ),
    },
  ]

  const onGridReady = (e: GridReadyEvent) => {
    e.api.sizeColumnsToFit()
  }

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>구독 관리</h1>
          <p className={styles.subtitle}>
            매장 구독 현황을 조회하고 관리합니다
          </p>
        </div>
      </div>

      {/* PC: AG Grid */}
      <div className={`${styles.gridWrap}`}>
        <AgGridReact
          ref={gridRef}
          rowData={subscriptions}
          columnDefs={colDefs}
          onGridReady={onGridReady}
          domLayout="autoHeight"
          theme={agTheme}
          rowSelection={{ mode: 'multiRow', enableClickSelection: false }}
        />
      </div>

      {/* 모바일: 카드 */}
      <div className={styles.cardList}>
        {subscriptions.map((sub) => (
          <div key={sub.subscription_id} className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.cardLeft}>
                <span className={styles.cardName}>{sub.shop_name}</span>
                <span className={styles[statusClass[sub.status]]}>
                  {statusLabel[sub.status]}
                </span>
              </div>
              <button
                className={styles.detailBtn}
                onClick={() => {
                  setSelectedSub(sub)
                  setDetailModalOpen(true)
                }}
              >
                <MdSearch size={16} />
              </button>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>플랜</span>
                <span className={styles.cardValue}>{sub.plan_name}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>만료일</span>
                <span className={styles.cardValue}>
                  {formatDate(sub.current_period_end)}
                </span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>SMS 사용</span>
                <span className={styles.cardValue}>{sub.sms_used}건</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <SubscriptionDetailModal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        subscription={selectedSub}
      />
    </div>
  )
}
