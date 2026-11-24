import { useQueryClient } from '@tanstack/react-query'
import type { ColDef } from 'ag-grid-community'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { MdAdd, MdClose, MdDelete, MdKeyboardArrowDown, MdSearch } from 'react-icons/md'
import { qk } from '../../../api/queryKeys.ts'
import AdminPageHeader from '../../../components/admin/AdminPageHeader.tsx'
import FilterPanel from '../../../components/admin/FilterPanel.tsx'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import Pagination from '../../../components/ui/pagination/Pagination.tsx'
import { getPlans } from '../../../features/admin/plans/api/plans.api.ts'
import {
  useCreatePlan,
  useDeletePlan,
  usePlans,
  useUpdatePlan,
} from '../../../features/admin/plans/api/usePlans.ts'
import type { Plan, PlanInput } from '../../../features/admin/plans/types.ts'
import type { ApiError } from '../../../api/client.ts'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import { getPageState, savePageState } from '../../../store/pageStateStore.ts'
import { toast } from '../../../store/toastStore.ts'
import { useUIStore } from '../../../store/uiStore.ts'
import PlanDeleteModal from './PlanDeleteModal.tsx'
import PlanFormModal from './PlanFormModal.tsx'
import styles from '../../../styles/adminPage.module.css'

const PAGE_SIZE = 15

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

type PlansPageState = { page: number; name?: string; isActive?: boolean }

export default function PlansPage() {
  const location = useLocation()
  const fromPin = (location.state as { fromPin?: boolean } | null)?.fromPin === true
  const saved = fromPin ? getPageState<PlansPageState>(location.pathname) : undefined

  const isMobile = useIsMobile(1279)
  const isTrulyMobile = useIsMobile(767)
  const { sidebarOpen } = useUIStore()
  const mobileDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [page, setPage] = useState(saved?.page ?? 0)
  const [name, setName] = useState<string | undefined>(saved?.name)
  const [isActive, setIsActive] = useState<boolean | undefined>(saved?.isActive)
  const [filterModalOpen, setFilterModalOpen] = useState(false)
  const [mobileNameInput, setMobileNameInput] = useState(name ?? '')
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const mobileFilterRef = useRef<HTMLDivElement>(null)

  // 외부에서(필터 초기화, 뒤로가기 복원 등) name이 바뀌면 모바일 입력칸도 맞춰 보여줌 — 사용자가
  // 직접 타이핑할 땐 debounce된 handleMobileNameChange만 거치므로 아래 비교에 안 걸림
  const [prevName, setPrevName] = useState(name)
  if (name !== prevName) {
    setPrevName(name)
    setMobileNameInput(name ?? '')
  }

  useEffect(() => {
    if (!mobileExpanded) return
    const handler = (e: MouseEvent) => {
      if (!mobileFilterRef.current?.contains(e.target as Node))
        setMobileExpanded(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [mobileExpanded])

  const handleMobileNameChange = (value: string) => {
    setMobileNameInput(value)
    if (mobileDebounceRef.current) clearTimeout(mobileDebounceRef.current)
    mobileDebounceRef.current = setTimeout(() => {
      setName(value.trim() || undefined)
      setPage(0)
    }, 300)
  }

  const queryClient = useQueryClient()
  const { data, isLoading } = usePlans(page, PAGE_SIZE, name, isActive)
  const items = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const [formModalOpen, setFormModalOpen] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      const isTyping =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        (e.target as HTMLElement).isContentEditable

      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        if (formModalOpen || deleteModalOpen) return
        e.preventDefault()
        if (!isMobile) setFilterModalOpen(true)
        return
      }

      if (e.key === 'Backspace' && !filterModalOpen && !formModalOpen && !deleteModalOpen && !isTyping) {
        setName(undefined)
        setIsActive(undefined)
        setPage(0)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [filterModalOpen, formModalOpen, deleteModalOpen, isMobile, name, isActive])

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

  useEffect(() => {
    savePageState(location.pathname, { page, name, isActive })
  }, [page, name, isActive, location.pathname])

  const resetFilter = () => {
    setName(undefined)
    setIsActive(undefined)
    setPage(0)
  }

  const createMut = useCreatePlan()
  const updateMut = useUpdatePlan()
  const deleteMut = useDeletePlan()
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null)
  const [deletingPlan, setDeletingPlan] = useState<Plan | null>(null)

  const colDefs = useMemo<ColDef<Plan>[]>(() => [
    {
      headerName: '#',
      width: 56,
      pinned: 'left',
      resizable: false,
      sortable: false,
      valueGetter: (p) => (p.node?.rowIndex ?? 0) + 1 + page * PAGE_SIZE,
    },
    { field: 'sort_order', headerName: '순서', width: 80 },
    {
      field: 'name',
      headerName: '플랜명',
      width: 150,
      cellRenderer: (p: { value: string; data: Plan }) => (
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {p.value}
          {p.data.is_default && <StatusBadge label="기본" variant="info" />}
        </span>
      ),
    },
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
  ], [page, setEditingPlan, setFormModalOpen])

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
    const callbacks = {
      onSuccess: () => toast.success('저장됐어요'),
      onError: () => toast.error('저장에 실패했어요'),
    }
    if (editingPlan) {
      updateMut.mutate({ id: editingPlan.id, patch: data }, callbacks)
    } else {
      createMut.mutate(data, callbacks)
    }
    setFormModalOpen(false)
  }

  const handleDeleteConfirm = () => {
    if (deletingPlan) {
      deleteMut.mutate(deletingPlan.id, {
        onSuccess: () => toast.success('삭제됐어요'),
        onError: (err: unknown) => toast.error((err as ApiError).message ?? '삭제에 실패했어요'),
      })
    } else {
      const ids = selectedIds
      setSelectedIds([])
      Promise.allSettled(ids.map((id) => deleteMut.mutateAsync(id))).then((results) => {
        const failed = results.filter((r) => r.status === 'rejected').length
        if (failed === 0) {
          toast.success(`${ids.length}개 삭제됐어요`)
        } else {
          toast.error(`${ids.length - failed}개 삭제됐고, ${failed}개는 실패했어요`)
        }
      })
    }
    setDeleteModalOpen(false)
  }

  const deleteCount = deletingPlan ? 1 : selectedIds.length
  const hasFilter = name !== undefined || isActive !== undefined

  if (isLoading) return (
    <div className={styles.pageLoader}>
      <Spinner />
    </div>
  )

  return (
    <div className={styles.page}>
      <AdminPageHeader
        title="플랜 관리"
        subtitle={`총 ${total}개의 플랜이 등록되어 있습니다`}
        hasFilter={hasFilter}
        onFilterOpen={() => setFilterModalOpen(true)}
        onFilterReset={resetFilter}
      >
        {selectedIds.length > 0 && (
          <button className={styles.deleteBtn} onClick={handleBatchDelete}>
            <MdDelete size={16} />
            {selectedIds.length}개 삭제
          </button>
        )}
        <button className={styles.addBtn} onClick={handleAdd} title="플랜 추가">
          <MdAdd size={20} />
        </button>
      </AdminPageHeader>

      {/* 모바일: 인라인 필터 */}
      {isMobile && (
        <div ref={mobileFilterRef} className={styles.mobileFilter}>
          <div
            className={`${styles.mobileFilterPanel} ${mobileExpanded ? styles.mobileFilterPanelOpen : ''} ${hasFilter ? styles.mobileFilterPanelActive : ''}`}
          >
            <MdSearch size={18} className={styles.mobileFilterIcon} />
            <input
              className={styles.mobileFilterInput}
              placeholder="플랜명으로 검색..."
              value={mobileNameInput}
              onChange={(e) => handleMobileNameChange(e.target.value)}
            />
            {hasFilter && (
              <button
                className={styles.mobileResetBtn}
                onClick={() => { resetFilter(); setMobileNameInput('') }}
              >
                <MdClose size={14} />
              </button>
            )}
            <span className={styles.mobileFilterDivider} />
            <button
              className={`${styles.mobileExpandToggle} ${isActive !== undefined ? styles.mobileExpandToggleActive : ''}`}
              onClick={() => setMobileExpanded((v) => !v)}
            >
              <MdKeyboardArrowDown
                size={20}
                className={`${styles.mobileExpandIcon} ${mobileExpanded ? styles.mobileExpandIconOpen : ''}`}
              />
            </button>
          </div>

          <div
            className={`${styles.mobileExpandSection} ${mobileExpanded ? styles.mobileExpandSectionOpen : ''}`}
          >
            <div className={styles.mobileExpandInner}>
              <div className={styles.mobileExpandRow}>
                <span className={styles.mobileExpandLabel}>상태</span>
                <div className={styles.mobileStatusChips}>
                  {(
                    [
                      { label: '전체', value: undefined },
                      { label: '활성', value: true },
                      { label: '비활성', value: false },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={String(opt.value)}
                      className={`${styles.mobileStatusChip} ${isActive === opt.value ? styles.mobileStatusChipActive : ''}`}
                      onClick={() => { setIsActive(opt.value); setPage(0) }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PC: AG Grid */}
      <DataGrid
        rowData={items}
        columnDefs={colDefs}
        selectable
        fixedRows={PAGE_SIZE}
        getRowId={(r) => r.id}
        onRowSelected={(rows) => setSelectedIds(rows.map((r) => r.id))}
      />

      {/* 데스크탑: 인라인 페이지네이션 */}
      <div className={styles.desktopPagination}>
        <Pagination
          page={page}
          totalPages={totalPages}
          total={total}
          onChange={setPage}
        />
      </div>

      {/* 모바일: 하단 고정 페이지네이션 바 */}
      {isMobile && (
        <div
          className={styles.mobilePaginationBar}
          style={isTrulyMobile ? {} : { left: sidebarOpen ? '270px' : '64px' }}
        >
          <Pagination
            page={page}
            totalPages={totalPages}
            total={total}
            onChange={setPage}
          />
        </div>
      )}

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
                {plan.is_default && <StatusBadge label="기본" variant="info" />}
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
                <span className={styles.cardValue}>{formatPrice(plan.price)}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>연간 가격</span>
                <span className={styles.cardValue}>{formatPrice(plan.annual_price)}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>최대 직원</span>
                <span className={styles.cardValue}>{formatLimit(plan.max_staff)}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>시술 전/후 사진</span>
                <span className={styles.cardValue}>{formatPhotoLimit(plan.max_photo_per_session)}</span>
              </div>
            </div>
          </div>
        ))}

        <button className={styles.fab} onClick={handleAdd}>
          <MdAdd size={24} />
        </button>
      </div>

      {!isMobile && (
        <FilterPanel
          isOpen={filterModalOpen}
          onClose={() => setFilterModalOpen(false)}
          searchPlaceholder="플랜명으로 검색..."
          searchValue={name}
          onSearchChange={(v) => { setName(v); setPage(0) }}
          bubbles={[{
            label: '상태',
            value: isActive,
            options: [
              { label: '전체', value: undefined },
              { label: '활성', value: true },
              { label: '비활성', value: false },
            ],
            onChange: (v) => { setIsActive(v as boolean | undefined); setPage(0) },
          }]}
        />
      )}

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
