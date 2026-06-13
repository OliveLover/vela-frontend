import type { ColDef } from 'ag-grid-community'
import { useState } from 'react'
import { MdSearch } from 'react-icons/md'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import { useSubscriptions } from '../../../features/admin/subscriptions/api/useSubscriptions.ts'
import type {
  Subscription,
  SubscriptionStatus,
} from '../../../features/admin/subscriptions/types.ts'
import SubscriptionDetailModal from './SubscriptionDetailModal.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import styles from './SubscriptionsPage.module.css'

const statusLabel: Record<SubscriptionStatus, string> = {
  active: '활성',
  inactive: '비활성',
  trial: '체험',
  cancelled: '해지',
}

const statusVariant: Record<
  SubscriptionStatus,
  'success' | 'neutral' | 'info' | 'danger'
> = {
  active: 'success',
  inactive: 'neutral',
  trial: 'info',
  cancelled: 'danger',
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('ko-KR')
}

export default function SubscriptionsPage() {
  const { data: subscriptions = [], isLoading } = useSubscriptions()
  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [selectedSub, setSelectedSub] = useState<Subscription | null>(null)

  const colDefs: ColDef<Subscription>[] = [
    { field: 'shop_name', headerName: '매장', flex: 2 },
    { field: 'plan_name', headerName: '플랜', flex: 1 },
    {
      field: 'status',
      headerName: '상태',
      width: 100,
      cellRenderer: (p: { value: SubscriptionStatus }) => (
        <StatusBadge
          label={statusLabel[p.value]}
          variant={statusVariant[p.value]}
        />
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

  if (isLoading) return <div className={styles.pageLoader}>
      <Spinner />
    </div>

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
      <DataGrid rowData={subscriptions} columnDefs={colDefs} pagination />

      {/* 모바일: 카드 */}
      <div className={styles.cardList}>
        {subscriptions.map((sub) => (
          <div key={sub.subscription_id} className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.cardLeft}>
                <span className={styles.cardName}>{sub.shop_name}</span>
                <StatusBadge
                  label={statusLabel[sub.status]}
                  variant={statusVariant[sub.status]}
                />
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
