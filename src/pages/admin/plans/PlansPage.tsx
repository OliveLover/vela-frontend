import type {
  ColDef,
  GridReadyEvent,
  RowSelectedEvent,
} from 'ag-grid-community'
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import { useCallback, useRef, useState } from 'react'
import { MdAdd, MdDelete, MdSearch } from 'react-icons/md'
import PlanDeleteModal from './PlanDeleteModal.tsx'
import PlanFormModal from './PlanFormModal.tsx'
import styles from './PlansPage.module.css'

ModuleRegistry.registerModules([AllCommunityModule])

export interface Plan {
  plan_id: string
  name: string
  sort_order: number
  price: number
  annual_price: number
  max_shops: number | null
  max_staff: number | null
  is_active: boolean
  created_at: string
  updated_at: string
}

// 더미 데이터 (API 연동 전)
const dummyPlans: Plan[] = [
  {
    plan_id: '1',
    name: 'Free',
    sort_order: 1,
    price: 0,
    annual_price: 0,
    max_shops: 1,
    max_staff: 2,
    is_active: true,
    created_at: '2025-01-01',
    updated_at: '2025-01-01',
  },
  {
    plan_id: '2',
    name: 'Basic',
    sort_order: 2,
    price: 29000,
    annual_price: 290000,
    max_shops: 3,
    max_staff: 10,
    is_active: true,
    created_at: '2025-01-01',
    updated_at: '2025-01-01',
  },
  {
    plan_id: '3',
    name: 'Pro',
    sort_order: 3,
    price: 59000,
    annual_price: 590000,
    max_shops: 10,
    max_staff: 50,
    is_active: true,
    created_at: '2025-01-01',
    updated_at: '2025-01-01',
  },
  {
    plan_id: '4',
    name: 'Enterprise',
    sort_order: 4,
    price: 99000,
    annual_price: 990000,
    max_shops: null,
    max_staff: null,
    is_active: false,
    created_at: '2025-01-01',
    updated_at: '2025-01-01',
  },
]

function formatPrice(price: number) {
  if (price === 0) return '무료'
  return `₩${price.toLocaleString()}`
}

function formatLimit(val: number | null) {
  return val === null ? '무제한' : `${val.toLocaleString()}`
}

export default function PlansPage() {
  const gridRef = useRef<AgGridReact>(null)
  const [plans, setPlans] = useState<Plan[]>(dummyPlans)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [formModalOpen, setFormModalOpen] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null)
  const [deletingPlan, setDeletingPlan] = useState<Plan | null>(null)

  // AG Grid 컬럼 정의
  const colDefs: ColDef<Plan>[] = [
    {
      checkboxSelection: true,
      headerCheckboxSelection: true,
      width: 48,
      resizable: false,
      pinned: 'left',
    },
    { field: 'sort_order', headerName: '순서', width: 80 },
    { field: 'name', headerName: '플랜명', flex: 1 },
    {
      field: 'price',
      headerName: '월 가격',
      flex: 1,
      valueFormatter: (p) => formatPrice(p.value),
    },
    {
      field: 'annual_price',
      headerName: '연간 가격',
      flex: 1,
      valueFormatter: (p) => formatPrice(p.value),
    },
    {
      field: 'max_shops',
      headerName: '최대 매장',
      flex: 1,
      valueFormatter: (p) => formatLimit(p.value),
    },
    {
      field: 'max_staff',
      headerName: '최대 스태프',
      flex: 1,
      valueFormatter: (p) => formatLimit(p.value),
    },
    {
      field: 'is_active',
      headerName: '상태',
      width: 100,
      cellRenderer: (p: { value: boolean }) => (
        <span className={p.value ? styles.badgeActive : styles.badgeInactive}>
          {p.value ? '활성' : '비활성'}
        </span>
      ),
    },
    {
      headerName: '',
      width: 80,
      resizable: false,
      cellRenderer: (p: { data: Plan }) => (
        <button
          className={styles.editBtn}
          onClick={() => {
            setEditingPlan(p.data)
            setFormModalOpen(true)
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

  const onRowSelected = useCallback((e: RowSelectedEvent<Plan>) => {
    const selected = e.api.getSelectedRows().map((r) => r.plan_id)
    setSelectedIds(selected)
  }, [])

  const handleAdd = () => {
    setEditingPlan(null)
    setFormModalOpen(true)
  }

  const handleBatchDelete = () => {
    setDeletingPlan(null)
    setDeleteModalOpen(true)
  }

  const handleMobileDelete = (plan: Plan) => {
    setDeletingPlan(plan)
    setDeleteModalOpen(true)
  }

  const handleFormSave = (
    data: Omit<Plan, 'plan_id' | 'created_at' | 'updated_at'>
  ) => {
    if (editingPlan) {
      setPlans((prev) =>
        prev.map((p) =>
          p.plan_id === editingPlan.plan_id
            ? { ...p, ...data, updated_at: new Date().toISOString() }
            : p
        )
      )
    } else {
      const newPlan: Plan = {
        ...data,
        plan_id: String(Date.now()),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
      setPlans((prev) => [...prev, newPlan])
    }
    setFormModalOpen(false)
  }

  const handleDeleteConfirm = () => {
    if (deletingPlan) {
      setPlans((prev) => prev.filter((p) => p.plan_id !== deletingPlan.plan_id))
    } else {
      setPlans((prev) => prev.filter((p) => !selectedIds.includes(p.plan_id)))
      setSelectedIds([])
    }
    setDeleteModalOpen(false)
  }

  const deleteCount = deletingPlan ? 1 : selectedIds.length

  return (
    <div className={styles.page}>
      {/* 페이지 헤더 */}
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>플랜 관리</h1>
          <p className={styles.subtitle}>구독 플랜을 생성하고 관리합니다</p>
        </div>
        <div className={styles.actions}>
          {selectedIds.length > 0 && (
            <button className={styles.deleteBtn} onClick={handleBatchDelete}>
              <MdDelete size={16} />
              {selectedIds.length}개 삭제
            </button>
          )}
          <button className={styles.addBtn} onClick={handleAdd}>
            <MdAdd size={18} />
            플랜 추가
          </button>
        </div>
      </div>

      {/* PC: AG Grid */}
      <div className={`${styles.gridWrap} ag-theme-quartz`}>
        <AgGridReact
          ref={gridRef}
          rowData={plans}
          columnDefs={colDefs}
          rowSelection="multiple"
          onRowSelected={onRowSelected}
          onGridReady={onGridReady}
          domLayout="autoHeight"
          suppressRowClickSelection
        />
      </div>

      {/* 모바일: 카드 */}
      <div className={styles.cardList}>
        {plans.map((plan) => (
          <div key={plan.plan_id} className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.cardLeft}>
                <span className={styles.cardName}>{plan.name}</span>
                <span
                  className={
                    plan.is_active ? styles.badgeActive : styles.badgeInactive
                  }
                >
                  {plan.is_active ? '활성' : '비활성'}
                </span>
              </div>
              <div className={styles.cardBtns}>
                <button
                  className={styles.editBtn}
                  onClick={() => {
                    setEditingPlan(plan)
                    setFormModalOpen(true)
                  }}
                >
                  <MdSearch size={16} />
                </button>
                <button
                  className={styles.deleteBtnSm}
                  onClick={() => handleMobileDelete(plan)}
                >
                  <MdDelete size={16} />
                </button>
              </div>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>월 가격</span>
                <span className={styles.cardValue}>
                  {formatPrice(plan.price)}
                </span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>연간 가격</span>
                <span className={styles.cardValue}>
                  {formatPrice(plan.annual_price)}
                </span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>최대 매장</span>
                <span className={styles.cardValue}>
                  {formatLimit(plan.max_shops)}
                </span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>최대 스태프</span>
                <span className={styles.cardValue}>
                  {formatLimit(plan.max_staff)}
                </span>
              </div>
            </div>
          </div>
        ))}

        {/* 모바일 플로팅 추가 버튼 */}
        <button className={styles.fab} onClick={handleAdd}>
          <MdAdd size={24} />
        </button>
      </div>

      {/* 플랜 추가/수정 모달 */}
      <PlanFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        plan={editingPlan}
        onSave={handleFormSave}
      />

      {/* 삭제 확인 모달 */}
      <PlanDeleteModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
        count={deleteCount}
        planName={deletingPlan?.name}
      />
    </div>
  )
}
