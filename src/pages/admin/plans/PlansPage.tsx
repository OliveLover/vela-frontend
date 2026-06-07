import type { ColDef } from 'ag-grid-community'
import { useState } from 'react'
import { MdAdd, MdDelete, MdSearch } from 'react-icons/md'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import {
  useCreatePlan,
  useDeletePlan,
  usePlans,
  useUpdatePlan,
} from '../../../features/admin/plans/api/usePlans.ts'
import type { Plan, PlanInput } from '../../../features/admin/plans/types.ts'
import PlanDeleteModal from './PlanDeleteModal.tsx'
import PlanFormModal from './PlanFormModal.tsx'
import styles from './PlansPage.module.css'

function formatPrice(price: number) {
  if (price === 0) return '무료'
  return `₩${price.toLocaleString()}`
}

function formatLimit(val: number | null) {
  return val === null ? '무제한' : `${val.toLocaleString()}`
}

function formatPhotoLimit(val: number | null) {
  return val === null ? '불가' : `각 ${val}장`
}

export default function PlansPage() {
  const { data: plans = [], isLoading } = usePlans()
  const createMut = useCreatePlan()
  const updateMut = useUpdatePlan()
  const deleteMut = useDeletePlan()
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [formModalOpen, setFormModalOpen] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null)
  const [deletingPlan, setDeletingPlan] = useState<Plan | null>(null)

  const colDefs: ColDef<Plan>[] = [
    { field: 'sort_order', headerName: '순서', width: 80 },
    { field: 'name', headerName: '플랜명', width: 120 },
    {
      field: 'description',
      headerName: '설명',
      flex: 2,
      valueFormatter: (p) => p.value ?? '-',
    },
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
      field: 'max_staff',
      headerName: '최대 직원',
      flex: 1,
      valueFormatter: (p) => formatLimit(p.value),
    },
    {
      field: 'max_photo_per_session',
      headerName: '시술 전/후 사진',
      flex: 1,
      valueFormatter: (p) => formatPhotoLimit(p.value),
    },
    {
      field: 'is_active',
      headerName: '상태',
      width: 100,
      cellRenderer: (p: { value: boolean }) => (
        <StatusBadge
          label={p.value ? '활성' : '비활성'}
          variant={p.value ? 'success' : 'neutral'}
        />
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

  const handleFormSave = (data: PlanInput) => {
    if (editingPlan) {
      updateMut.mutate({ id: editingPlan.id, patch: data })
    } else {
      createMut.mutate(data)
    }
    setFormModalOpen(false)
  }

  const handleDeleteConfirm = () => {
    if (deletingPlan) {
      deleteMut.mutate(deletingPlan.id)
    } else {
      selectedIds.forEach((id) => deleteMut.mutate(id))
      setSelectedIds([])
    }
    setDeleteModalOpen(false)
  }

  const deleteCount = deletingPlan ? 1 : selectedIds.length

  if (isLoading) return <div className={styles.page}>불러오는 중...</div>
  return (
    <div className={styles.page}>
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
      <DataGrid
        rowData={plans}
        columnDefs={colDefs}
        selectable
        onRowSelected={(rows) => setSelectedIds(rows.map((r) => r.id))}
      />

      {/* 모바일: 카드 */}
      <div className={styles.cardList}>
        {plans.map((plan) => (
          <div key={plan.id} className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.cardLeft}>
                <span className={styles.cardName}>{plan.name}</span>
                <StatusBadge
                  label={plan.is_active ? '활성' : '비활성'}
                  variant={plan.is_active ? 'success' : 'neutral'}
                />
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
                <span className={styles.cardLabel}>최대 직원</span>
                <span className={styles.cardValue}>
                  {formatLimit(plan.max_staff)}
                </span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>시술 전/후 사진</span>
                <span className={styles.cardValue}>
                  {formatPhotoLimit(plan.max_photo_per_session)}
                </span>
              </div>
            </div>
          </div>
        ))}

        <button className={styles.fab} onClick={handleAdd}>
          <MdAdd size={24} />
        </button>
      </div>

      <PlanFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        plan={editingPlan}
        onSave={handleFormSave}
      />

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
