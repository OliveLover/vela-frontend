import type { ColDef } from 'ag-grid-community'
import { useEffect, useState } from 'react'
import { MdAdd, MdClose, MdDelete, MdSearch, MdTune } from 'react-icons/md'
import { useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import PulseDot from '../../../components/ui/dot/PulseDot.tsx'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import Pagination from '../../../components/ui/pagination/Pagination.tsx'
import { getPlans } from '../../../features/admin/plans/api/plans.api.ts'
import {
  useCreatePlan,
  useDeletePlan,
  usePlans,
  useUpdatePlan,
} from '../../../features/admin/plans/api/usePlans.ts'
import type { Plan, PlanInput } from '../../../features/admin/plans/types.ts'
import PlanDeleteModal from './PlanDeleteModal.tsx'
import PlanFilterPanel from './PlanFilterPanel.tsx'
import PlanFormModal from './PlanFormModal.tsx'
import styles from './PlansPage.module.css'

const PAGE_SIZE = 16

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
  const [page, setPage] = useState(0)
  const [name, setName] = useState<string | undefined>(undefined)
  const [isActive, setIsActive] = useState<boolean | undefined>(undefined)
  const [filterModalOpen, setFilterModalOpen] = useState(false)

  const queryClient = useQueryClient()
  const { data, isLoading } = usePlans(page, PAGE_SIZE, name, isActive)
  const items = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  // 단축키
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement).isContentEditable

      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault()
        setFilterModalOpen(true)
        return
      }

      // 스포라이트 닫혀있고, 입력 중 아닐 때 Backspace → 필터 초기화
      if (e.key === 'Backspace' && !filterModalOpen && !isTyping) {
        setName(undefined)
        setIsActive(undefined)
        setPage(0)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [filterModalOpen, name, isActive])

  // 인접 페이지 미리 가져오기
  useEffect(() => {
    if (page < totalPages - 1) {
      queryClient.prefetchQuery({
        queryKey: qk.plans.list(page + 1, PAGE_SIZE, name, isActive),
        queryFn: () => getPlans(page + 1, PAGE_SIZE, name, isActive),
      })
    }
    if (page > 0) {
      queryClient.prefetchQuery({
        queryKey: qk.plans.list(page - 1, PAGE_SIZE, name, isActive),
        queryFn: () => getPlans(page - 1, PAGE_SIZE, name, isActive),
      })
    }
  }, [page, totalPages, name, isActive, queryClient])

  const handleFilterApply = (newName: string | undefined, newIsActive: boolean | undefined) => {
    setName(newName)
    setIsActive(newIsActive)
    setPage(0)
  }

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
  const hasFilter = name !== undefined || isActive !== undefined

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
          <button className={styles.addBtn} onClick={handleAdd} title="플랜 추가">
            <MdAdd size={20} />
          </button>
          <button
            className={`${styles.filterBtn} ${hasFilter ? styles.filterBtnActive : ''}`}
            onClick={() => setFilterModalOpen(true)}
            title="필터 (Ctrl+F / ⌘F)"
          >
            <MdTune size={18} />
            {hasFilter && <PulseDot variant="adaptive" />}
          </button>
          {hasFilter && (
            <button
              className={styles.filterResetBtn}
              onClick={() => { setName(undefined); setIsActive(undefined); setPage(0) }}
              title="필터 초기화"
            >
              <MdClose size={14} />
              초기화
            </button>
          )}
        </div>
      </div>

      {/* PC: AG Grid */}
      <DataGrid
        rowData={items}
        columnDefs={colDefs}
        selectable
        fixedRows={PAGE_SIZE}
        onRowSelected={(rows) => setSelectedIds(rows.map((r) => r.id))}
      />

      <Pagination
        page={page}
        totalPages={totalPages}
        total={total}
        onChange={setPage}
      />

      {/* 모바일: 카드 */}
      <div className={styles.cardList}>
        {items.map((plan) => (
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

      <PlanFilterPanel
        isOpen={filterModalOpen}
        onClose={() => setFilterModalOpen(false)}
        name={name}
        isActive={isActive}
        onFilterChange={handleFilterApply}
      />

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
