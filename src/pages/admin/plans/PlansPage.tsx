import { useQueryClient } from '@tanstack/react-query'
import type { ColDef } from 'ag-grid-community'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import {
  MdAdd,
  MdClose,
  MdDelete,
  MdKeyboardArrowDown,
  MdSearch,
  MdTune,
} from 'react-icons/md'
import { qk } from '../../../api/queryKeys.ts'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import PulseDot from '../../../components/ui/dot/PulseDot.tsx'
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
  const [mobileNameInput, setMobileNameInput] = useState('')
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const mobileFilterRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!mobileExpanded) return
    const handler = (e: MouseEvent) => {
      if (!mobileFilterRef.current?.contains(e.target as Node))
        setMobileExpanded(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [mobileExpanded])

  // 외부에서 name이 초기화될 때 모바일 인풋도 동기화
  useEffect(() => {
    setMobileNameInput(name ?? '')
  }, [name])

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

  // 단축키 (모바일에서는 스포라이트 열지 않음)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      const isTyping =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        (e.target as HTMLElement).isContentEditable

      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault()
        if (!isMobile) setFilterModalOpen(true)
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
  }, [filterModalOpen, isMobile, name, isActive])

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

  useEffect(() => {
    savePageState(location.pathname, { page, name, isActive })
  }, [page, name, isActive, location.pathname])

  const handleFilterApply = (
    newName: string | undefined,
    newIsActive: boolean | undefined
  ) => {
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

  const colDefs = useMemo<ColDef<Plan>[]>(() => [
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
  ], [setEditingPlan, setFormModalOpen])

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
    const callbacks = {
      onSuccess: () => toast.success('삭제됐어요'),
      onError: (err: unknown) => toast.error((err as ApiError).message ?? '삭제에 실패했어요'),
    }
    if (deletingPlan) {
      deleteMut.mutate(deletingPlan.id, callbacks)
    } else {
      selectedIds.forEach((id) => deleteMut.mutate(id, callbacks))
      setSelectedIds([])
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
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>플랜 관리</h1>
          <p className={styles.subtitle}>총 {total}개의 플랜이 등록되어 있습니다</p>
        </div>
        <div className={styles.actions}>
          {selectedIds.length > 0 && (
            <button className={styles.deleteBtn} onClick={handleBatchDelete}>
              <MdDelete size={16} />
              {selectedIds.length}개 삭제
            </button>
          )}
          <button
            className={styles.addBtn}
            onClick={handleAdd}
            title="플랜 추가"
          >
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
              onClick={() => {
                setName(undefined)
                setIsActive(undefined)
                setPage(0)
              }}
              title="필터 초기화"
            >
              <MdClose size={14} />
              초기화
            </button>
          )}
        </div>
      </div>

      {/* 모바일: 항상 표시되는 인라인 필터 */}
      {isMobile && (
        <div ref={mobileFilterRef} className={styles.mobileFilter}>
          {/* 검색 인풋 + 오른쪽 끝 토글 버튼 */}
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
                onClick={() => {
                  setName(undefined)
                  setIsActive(undefined)
                  setPage(0)
                  setMobileNameInput('')
                }}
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

          {/* 추가 조건 영역 - 항상 렌더, CSS로 스르륵 열고 닫힘 */}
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
                      onClick={() => {
                        setIsActive(opt.value)
                        setPage(0)
                      }}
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

      {/* 모바일: 하단 고정 바에 페이지네이션 */}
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

      {!isMobile && (
        <PlanFilterPanel
          isOpen={filterModalOpen}
          onClose={() => setFilterModalOpen(false)}
          name={name}
          isActive={isActive}
          onFilterChange={handleFilterApply}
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
