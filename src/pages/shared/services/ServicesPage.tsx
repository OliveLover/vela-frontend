import type { ColDef } from 'ag-grid-community'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MdAdd, MdClose, MdDelete, MdKeyboardArrowDown, MdSearch } from 'react-icons/md'
import AdminPageHeader from '../../../components/admin/AdminPageHeader.tsx'
import FilterPanel from '../../../components/admin/FilterPanel.tsx'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import Pagination from '../../../components/ui/pagination/Pagination.tsx'
import {
  useCreateService,
  useDeleteService,
  useServices,
  useUpdateService,
} from '../../../features/services/api/useServices.ts'
import type { Service, ServiceInput } from '../../../features/services/types.ts'
import { useFocusTarget } from '../../../hooks/useFocusTarget.ts'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import { useAuthStore } from '../../../store/authStore.ts'
import { toast } from '../../../store/toastStore.ts'
import { useUIStore } from '../../../store/uiStore.ts'
import { formatDuration, formatPrice } from '../../../utils/format.ts'
import ServiceDeleteModal from './ServiceDeleteModal.tsx'
import ServiceFormModal from './ServiceFormModal.tsx'
import styles from './ServicesPage.module.css'

const PAGE_SIZE = 15

const STATUS_OPTIONS = [
  { label: '전체', value: undefined },
  { label: '활성', value: true },
  { label: '비활성', value: false },
] as const

export default function ServicesPage() {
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

  const { data: services = [], isLoading, isFetching } = useServices(userId)
  const createMut = useCreateService(userId)
  const updateMut = useUpdateService(userId)
  const deleteMut = useDeleteService(userId)

  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [formModalOpen, setFormModalOpen] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [editingService, setEditingService] = useState<Service | null>(null)
  const [deletingService, setDeletingService] = useState<Service | null>(null)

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
    let result = services
    if (search) {
      const q = search.toLowerCase()
      result = result.filter((s) => s.name.toLowerCase().includes(q))
    }
    if (isActive !== undefined) {
      result = result.filter((s) => s.is_active === isActive)
    }
    return result
  }, [services, search, isActive])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageServices = useMemo(
    () => filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [filtered, page]
  )

  // 알림(종모양)에서 "서비스 OO를 추가했어요" 클릭해서 들어왔을 때 바로 수정 모달을 열어줌
  useFocusTarget(
    services,
    (s) => s.service_id,
    (s) => {
      setEditingService(s)
      setFormModalOpen(true)
    }
  )

  const colDefs: ColDef<Service>[] = [
    {
      headerName: '#',
      width: 56,
      pinned: 'left',
      resizable: false,
      sortable: false,
      valueGetter: (p) => (p.node?.rowIndex ?? 0) + 1 + page * PAGE_SIZE,
    },
    { field: 'name', headerName: '서비스명', flex: 2 },
    {
      field: 'price',
      headerName: '가격',
      flex: 1,
      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end' },
      valueFormatter: (p) => formatPrice(p.value),
    },
    {
      field: 'duration_minutes',
      headerName: '소요 시간',
      flex: 1,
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
      cellRenderer: (p: { data: Service }) => (
        <button
          className={styles.detailBtn}
          onClick={() => {
            setEditingService(p.data)
            setFormModalOpen(true)
          }}
        >
          <MdSearch size={16} />
        </button>
      ),
    },
  ]

  const handleAdd = () => {
    setEditingService(null)
    setFormModalOpen(true)
  }

  const handleBatchDelete = () => {
    setDeletingService(null)
    setDeleteModalOpen(true)
  }

  const handleMobileDelete = (service: Service) => {
    setDeletingService(service)
    setDeleteModalOpen(true)
  }

  const handleFormSave = (data: ServiceInput) => {
    if (editingService) {
      updateMut.mutate({ id: editingService.service_id, patch: data })
    } else {
      createMut.mutate(data)
    }
    setFormModalOpen(false)
  }

  // 단건(모바일 카드의 개별 삭제)과 다건(체크박스 선택 삭제)을 같은 흐름으로 통일 —
  // 입력 확인 문구("삭제")와 완료 토스트 문구가 PC/모바일 상관없이 항상 동일하게 나오도록 함
  const handleDeleteConfirm = () => {
    const ids = deletingService ? [deletingService.service_id] : selectedIds
    // 선택한 것 중 활성 서비스가 하나라도 있으면 전체를 막음 (일부만 삭제되는 혼란 방지)
    const hasActive = ids.some((id) => services.find((s) => s.service_id === id)?.is_active)
    if (hasActive) {
      toast.error('선택한 서비스 중 활성 상태가 있어요. 먼저 모두 비활성화해주세요.')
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

  if (isLoading && !services.length) {
    return <div className={styles.pageLoader}><Spinner /></div>
  }

  return (
    <div className={styles.page}>
      <AdminPageHeader
        title="서비스 관리"
        subtitle={`총 ${filtered.length}개의 서비스가 등록되어 있습니다`}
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
          서비스 추가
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
              placeholder="서비스명으로 검색..."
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
        rowData={pageServices}
        columnDefs={colDefs}
        selectable
        fixedRows={PAGE_SIZE}
        isFetching={isFetching}
        getRowId={(r) => r.service_id}
        onRowSelected={(rows) => setSelectedIds(rows.map((r) => r.service_id))}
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
        {pageServices.map((service) => (
          <div key={service.service_id} className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.cardLeft}>
                <span className={styles.cardName}>{service.name}</span>
                <StatusBadge
                  label={service.is_active ? '활성' : '비활성'}
                  variant={service.is_active ? 'success' : 'neutral'}
                />
              </div>
              <div className={styles.cardBtns}>
                <button
                  className={styles.detailBtn}
                  onClick={() => {
                    setEditingService(service)
                    setFormModalOpen(true)
                  }}
                >
                  <MdSearch size={16} />
                </button>
                <button
                  className={styles.deleteBtnSm}
                  onClick={() => handleMobileDelete(service)}
                >
                  <MdDelete size={16} />
                </button>
              </div>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>가격</span>
                <span className={styles.cardValue}>{formatPrice(service.price)}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>소요 시간</span>
                <span className={styles.cardValue}>{formatDuration(service.duration_minutes)}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>등록자 / 수정자</span>
                <span className={styles.cardValue}>
                  {service.created_by_name || '-'} / {service.updated_by_name || '-'}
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
          searchPlaceholder="서비스명으로 검색..."
          searchValue={search}
          onSearchChange={(v) => { setSearch(v); setPage(0) }}
          bubbles={[{
            label: '상태',
            value: isActive,
            options: STATUS_OPTIONS.map(o => ({ ...o, value: o.value })),
            onChange: (v) => { setIsActive(v as boolean | undefined); setPage(0) },
          }]}
        />
      )}

      <ServiceFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        service={editingService}
        onSave={handleFormSave}
      />

      <ServiceDeleteModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
        count={deletingService ? 1 : selectedIds.length}
        serviceName={deletingService?.name}
      />
    </div>
  )
}
