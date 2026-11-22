import type { ColDef } from 'ag-grid-community'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MdAdd, MdArrowDownward, MdArrowUpward, MdClose, MdDelete, MdKeyboardArrowDown, MdRemove, MdSearch } from 'react-icons/md'
import AdminPageHeader from '../../../components/admin/AdminPageHeader.tsx'
import FilterPanel from '../../../components/admin/FilterPanel.tsx'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import Pagination from '../../../components/ui/pagination/Pagination.tsx'
import {
  useCreateSubscriptionPlan,
  useDeleteSubscriptionPlan,
  useSubscriptionPlans,
  useUpdateSubscriptionPlan,
} from '../../../features/subscriptions/api/useSubscriptions.ts'
import type { CycleUnit, SubscriptionPlan, SubscriptionPlanInput } from '../../../features/subscriptions/types.ts'
import { useServices } from '../../../features/services/api/useServices.ts'
import type { Service } from '../../../features/services/types.ts'
import { useFocusTarget } from '../../../hooks/useFocusTarget.ts'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import { useAuthStore } from '../../../store/authStore.ts'
import { toast } from '../../../store/toastStore.ts'
import { useUIStore } from '../../../store/uiStore.ts'
import { formatPrice } from '../../../utils/format.ts'
import SubscriptionPlanDeleteModal from './SubscriptionPlanDeleteModal.tsx'
import SubscriptionPlanFormModal from './SubscriptionPlanFormModal.tsx'
import styles from './SubscriptionPlansPage.module.css'

const PAGE_SIZE = 15

const STATUS_OPTIONS = [
  { label: '전체', value: undefined },
  { label: '활성', value: true },
  { label: '비활성', value: false },
] as const

const cycleLabel: Record<CycleUnit, string> = { WEEK: '주', MONTH: '월' }

function formatItems(plan: SubscriptionPlan) {
  return plan.items
    .map((i) => i.type === 'AMOUNT'
      ? `${i.service_name} ${(i.amount_per_cycle ?? 0).toLocaleString()}원/${cycleLabel[i.cycle_unit]}`
      : `${i.service_name} ${i.count_per_cycle}회/${cycleLabel[i.cycle_unit]}`)
    .join(', ')
}

function formatDuration(months: number) {
  return `${months}개월`
}

// 이 구독을 구성한 서비스들을 정가로 따로따로 샀을 때의 금액(=구성 가치) 대비, 실제 판매가로
// 소비자가 얻는 가치 비율. 50% 할인(판매가가 정가의 절반)이면 정가 대비 200%의 가치를 받는 셈
function calcValuePercent(plan: SubscriptionPlan, serviceList: Service[]): number | null {
  if (plan.price <= 0) return null
  const configuredValue = plan.items.reduce((sum, item) => {
    if (item.type === 'AMOUNT') {
      return sum + (item.amount_per_cycle ?? 0)
    }
    const price = serviceList.find((s) => s.service_id === item.service_id)?.price ?? 0
    return sum + price * (item.count_per_cycle ?? 0)
  }, 0)
  const totalValue = configuredValue * plan.duration_months
  return Math.round((totalValue / plan.price) * 100)
}

export default function SubscriptionPlansPage() {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const isMobile = useIsMobile(1279)
  const isTrulyMobile = useIsMobile(767)
  const { sidebarOpen } = useUIStore()

  const [page, setPage] = useState(0)
  const [search, setSearch] = useState<string | undefined>()
  const [isActive, setIsActive] = useState<boolean | undefined>()
  const [filterModalOpen, setFilterModalOpen] = useState(false)
  const [mobileSearchInput, setMobileSearchInput] = useState(search ?? '')
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const mobileFilterRef = useRef<HTMLDivElement>(null)
  const mobileDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const { data: plans = [], isLoading, isFetching } = useSubscriptionPlans(userId)
  const { data: serviceList = [] } = useServices(userId)
  const createMut = useCreateSubscriptionPlan(userId)
  const updateMut = useUpdateSubscriptionPlan(userId)
  const deleteMut = useDeleteSubscriptionPlan(userId)

  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [formModalOpen, setFormModalOpen] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  // 클릭 시점의 스냅샷(SubscriptionPlan 객체)을 그대로 들고 있으면, 그 사이 서비스 비활성화로
  // 인한 연쇄 비활성화처럼 목록이 백그라운드에서 갱신돼도 모달이 낡은 값을 계속 보여줄 수 있어서
  // id만 기억하고 plans에서 매번 최신값을 찾아 씀
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null)
  const editingPlan = plans.find((p) => p.plan_id === editingPlanId) ?? null
  const [deletingPlan, setDeletingPlan] = useState<SubscriptionPlan | null>(null)

  // 알림(종모양)에서 "정기구독 상품 OO을 추가했어요" 클릭해서 들어왔을 때 바로 수정 모달을 열어줌
  useFocusTarget(
    plans,
    (p) => p.plan_id,
    (p) => {
      setEditingPlanId(p.plan_id)
      setFormModalOpen(true)
    }
  )

  // 외부에서(필터 초기화 등) search가 바뀌면 모바일 입력칸도 맞춰 보여줌 — 사용자가 직접 타이핑할
  // 땐 debounce된 핸들러만 거치므로 아래 비교에 안 걸림
  const [prevSearch, setPrevSearch] = useState(search)
  if (search !== prevSearch) {
    setPrevSearch(search)
    setMobileSearchInput(search ?? '')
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

  const handleMobileSearchChange = (value: string) => {
    setMobileSearchInput(value)
    if (mobileDebounceRef.current) clearTimeout(mobileDebounceRef.current)
    mobileDebounceRef.current = setTimeout(() => {
      setSearch(value.trim() || undefined)
      setPage(0)
    }, 300)
  }

  const resetFilter = () => {
    setSearch(undefined)
    setIsActive(undefined)
    setMobileSearchInput('')
    setPage(0)
  }

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      const isTyping =
        tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement).isContentEditable
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        if (formModalOpen || deleteModalOpen) return
        e.preventDefault()
        if (!isMobile) setFilterModalOpen(true)
        return
      }
      if (e.key === 'Backspace' && !filterModalOpen && !formModalOpen && !deleteModalOpen && !isTyping) {
        resetFilter()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [filterModalOpen, formModalOpen, deleteModalOpen, isMobile])

  const hasFilter = search !== undefined || isActive !== undefined

  const filtered = useMemo(() => {
    let result = plans
    if (search) {
      const q = search.toLowerCase()
      result = result.filter((p) => p.name.toLowerCase().includes(q))
    }
    if (isActive !== undefined) {
      result = result.filter((p) => p.is_active === isActive)
    }
    return result
  }, [plans, search, isActive])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pagePlans = useMemo(
    () => filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [filtered, page]
  )

  const colDefs: ColDef<SubscriptionPlan>[] = [
    {
      headerName: '#',
      width: 56,
      pinned: 'left',
      resizable: false,
      sortable: false,
      valueGetter: (p) => (p.node?.rowIndex ?? 0) + 1 + page * PAGE_SIZE,
    },
    { field: 'name', headerName: '이름', flex: 1 },
    {
      headerName: '구성',
      flex: 2,
      valueGetter: (p) => (p.data ? formatItems(p.data) : ''),
    },
    {
      field: 'price',
      headerName: '판매가',
      flex: 1,
      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end' },
      valueFormatter: (p) => formatPrice(p.value),
    },
    {
      headerName: '혜택',
      width: 110,
      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end' },
      cellRenderer: (p: { data?: SubscriptionPlan }) => {
        const percent = p.data ? calcValuePercent(p.data, serviceList) : null
        if (percent === null) return <span>-</span>
        return (
          <span className={styles.valueBadgeWrap}>
            {percent > 100 ? (
              <MdArrowUpward size={12} className={styles.valueUpIcon} />
            ) : percent < 100 ? (
              <MdArrowDownward size={12} className={styles.valueDownIcon} />
            ) : (
              <MdRemove size={12} className={styles.valueNeutralIcon} />
            )}
            <StatusBadge
              label={`${percent}% 가치`}
              variant={percent > 100 ? 'success' : percent < 100 ? 'warning' : 'neutral'}
            />
          </span>
        )
      },
    },
    {
      field: 'duration_months',
      headerName: '유효기간',
      width: 100,
      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end' },
      valueFormatter: (p) => formatDuration(p.value),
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
      field: 'created_by_name',
      headerName: '등록자',
      width: 100,
      valueFormatter: (p) => p.value || '-',
    },
    {
      field: 'updated_by_name',
      headerName: '수정자',
      width: 100,
      valueFormatter: (p) => p.value || '-',
    },
    {
      headerName: '',
      width: 80,
      resizable: false,
      cellRenderer: (p: { data: SubscriptionPlan }) => (
        <button
          className={styles.detailBtn}
          onClick={() => {
            setEditingPlanId(p.data.plan_id)
            setFormModalOpen(true)
          }}
        >
          <MdSearch size={16} />
        </button>
      ),
    },
  ]

  const handleAdd = () => {
    setEditingPlanId(null)
    setFormModalOpen(true)
  }

  const handleBatchDelete = () => {
    setDeletingPlan(null)
    setDeleteModalOpen(true)
  }

  const handleMobileDelete = (plan: SubscriptionPlan) => {
    setDeletingPlan(plan)
    setDeleteModalOpen(true)
  }

  const handleFormSave = (data: SubscriptionPlanInput) => {
    if (editingPlan) {
      updateMut.mutate({ id: editingPlan.plan_id, patch: data })
    } else {
      createMut.mutate(data)
    }
    setFormModalOpen(false)
  }

  // 단건(모바일 카드의 개별 삭제)과 다건(체크박스 선택 삭제)을 같은 흐름으로 통일 —
  // 입력 확인 문구("삭제")와 완료 토스트 문구가 PC/모바일 상관없이 항상 동일하게 나오도록 함
  const handleDeleteConfirm = () => {
    const ids = deletingPlan ? [deletingPlan.plan_id] : selectedIds
    // 선택한 것 중 활성 상품이 하나라도 있으면 전체를 막음 (일부만 삭제되는 혼란 방지)
    const hasActive = ids.some((id) => plans.find((p) => p.plan_id === id)?.is_active)
    if (hasActive) {
      toast.error('선택한 상품 중 활성 상태가 있어요. 먼저 모두 비활성화해주세요.')
      setDeleteModalOpen(false)
      return
    }
    setSelectedIds([])
    Promise.allSettled(ids.map((id) => deleteMut.mutateAsync(id))).then((results) => {
      const failed = results.filter((r) => r.status === 'rejected').length
      if (failed === 0) {
        toast.success(`${ids.length}개 삭제됐어요`)
      } else {
        toast.error(`${ids.length - failed}개 삭제됐고, ${failed}개는 실패했어요`)
      }
    })
    setDeleteModalOpen(false)
  }

  if (isLoading && !plans.length) {
    return <div className={styles.pageLoader}><Spinner /></div>
  }

  return (
    <div className={styles.page}>
      <AdminPageHeader
        title="정기구독 관리"
        subtitle={`총 ${filtered.length}개의 구독 상품이 등록되어 있습니다`}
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
        <button className={styles.addBtn} onClick={handleAdd}>
          <MdAdd size={18} />
          구독 추가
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
              placeholder="구독 이름으로 검색..."
              value={mobileSearchInput}
              onChange={(e) => handleMobileSearchChange(e.target.value)}
            />
            {hasFilter && (
              <button className={styles.mobileResetBtn} onClick={resetFilter}>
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

          <div className={`${styles.mobileExpandSection} ${mobileExpanded ? styles.mobileExpandSectionOpen : ''}`}>
            <div className={styles.mobileExpandInner}>
              <div className={styles.mobileExpandRow}>
                <span className={styles.mobileExpandLabel}>상태</span>
                <div className={styles.mobileStatusChips}>
                  {STATUS_OPTIONS.map((opt) => (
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
        rowData={pagePlans}
        columnDefs={colDefs}
        selectable
        fixedRows={PAGE_SIZE}
        isFetching={isFetching}
        getRowId={(r) => r.plan_id}
        onRowSelected={(rows) => setSelectedIds(rows.map((r) => r.plan_id))}
      />

      {/* 데스크탑 페이지네이션 */}
      <div className={styles.desktopPagination}>
        <Pagination
          page={page}
          totalPages={totalPages}
          total={filtered.length}
          onChange={setPage}
        />
      </div>

      {/* 모바일 하단 고정 페이지네이션 바 */}
      {isMobile && (
        <div
          className={styles.mobilePaginationBar}
          style={isTrulyMobile ? {} : { left: sidebarOpen ? '270px' : '64px' }}
        >
          <Pagination
            page={page}
            totalPages={totalPages}
            total={filtered.length}
            onChange={setPage}
          />
        </div>
      )}

      {/* 모바일: 카드 */}
      <div className={`${styles.cardList}${isFetching ? ` ${styles.contentFading}` : ''}`}>
        {pagePlans.map((plan) => (
          <div key={plan.plan_id} className={styles.card}>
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
                  className={styles.detailBtn}
                  onClick={() => {
                    setEditingPlanId(plan.plan_id)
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
                <span className={styles.cardLabel}>구성</span>
                <span className={styles.cardValue}>{formatItems(plan)}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>판매가</span>
                <span className={styles.cardValue}>{formatPrice(plan.price)}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>혜택</span>
                <span className={styles.cardValue}>
                  {(() => {
                    const percent = calcValuePercent(plan, serviceList)
                    if (percent === null) return '-'
                    const arrow = percent > 100 ? '↑' : percent < 100 ? '↓' : '-'
                    return `${arrow} ${percent}% 가치`
                  })()}
                </span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>유효기간</span>
                <span className={styles.cardValue}>{formatDuration(plan.duration_months)}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>등록자 / 수정자</span>
                <span className={styles.cardValue}>
                  {plan.created_by_name || '-'} / {plan.updated_by_name || '-'}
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
        <FilterPanel
          isOpen={filterModalOpen}
          onClose={() => setFilterModalOpen(false)}
          searchPlaceholder="구독 이름으로 검색..."
          searchValue={search}
          onSearchChange={(v) => { setSearch(v); setPage(0) }}
          bubbles={[
            {
              label: '상태',
              value: isActive,
              options: STATUS_OPTIONS.map(o => ({ ...o, value: o.value })),
              onChange: (v) => { setIsActive(v as boolean | undefined); setPage(0) },
            },
          ]}
        />
      )}

      <SubscriptionPlanFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        plan={editingPlan}
        onSave={handleFormSave}
      />

      <SubscriptionPlanDeleteModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
        count={deletingPlan ? 1 : selectedIds.length}
        planName={deletingPlan?.name}
      />
    </div>
  )
}
