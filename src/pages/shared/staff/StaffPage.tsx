import type { ColDef } from 'ag-grid-community'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MdAdd, MdClose, MdKeyboardArrowDown, MdSearch } from 'react-icons/md'
import AdminPageHeader from '../../../components/admin/AdminPageHeader.tsx'
import FilterPanel from '../../../components/admin/FilterPanel.tsx'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import Pagination from '../../../components/ui/pagination/Pagination.tsx'
import {
  useDeleteStaff,
  useResetStaffPassword,
  useStaff,
  useUpdateStaff,
} from '../../../features/staff/api/useStaff.ts'
import type { ShopRole, StaffMember } from '../../../features/staff/types.ts'
import { useSettings } from '../../../features/settings/api/useSettings.ts'
import { useFocusTarget } from '../../../hooks/useFocusTarget.ts'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import { useAuthStore } from '../../../store/authStore.ts'
import { useUIStore } from '../../../store/uiStore.ts'
import { formatDate } from '../../../utils/format.ts'
import { roleLabel } from '../../../utils/roleLabel.ts'
import AddStaffModal from './AddStaffModal.tsx'
import StaffDeleteModal from './StaffDeleteModal.tsx'
import StaffDetailModal from './StaffDetailModal.tsx'
import styles from './StaffPage.module.css'

const PAGE_SIZE = 15

const ROLE_OPTIONS = [
  { label: '전체', value: undefined },
  { label: '매니저', value: 'MANAGER' },
  { label: '스태프', value: 'STAFF' },
] as const

const STATUS_OPTIONS = [
  { label: '전체', value: undefined },
  { label: '활성', value: true },
  { label: '비활성', value: false },
] as const

export default function StaffPage() {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const isMobile = useIsMobile(1279)
  const isTrulyMobile = useIsMobile(767)
  const { sidebarOpen } = useUIStore()

  const { data: allStaff = [], isLoading, isFetching } = useStaff(userId)
  const { data: settings } = useSettings(userId)
  // plan_name이 없으면 플랜 자체가 없어서 무제한, 있는데 max_staff가 null이면 그 항목은
  // 0(직원 추가 불가)을 의미함 — ShopSettingsResponse와 동일한 구분(2026-11-24)
  const staffLimit = !settings
    ? Infinity
    : !settings.plan_name
      ? Infinity
      : (settings.max_staff ?? 0)
  const activeStaffCount = allStaff.filter((s) => s.is_active).length
  const staffLimitReached = staffLimit !== Infinity && activeStaffCount >= staffLimit

  const updateMut = useUpdateStaff(userId)
  const deleteMut = useDeleteStaff(userId)
  const resetPasswordMut = useResetStaffPassword(userId)

  const [page, setPage] = useState(0)
  const [search, setSearch] = useState<string | undefined>()
  const [role, setRole] = useState<Extract<ShopRole, 'MANAGER' | 'STAFF'> | undefined>()
  const [isActive, setIsActive] = useState<boolean | undefined>()
  const [filterModalOpen, setFilterModalOpen] = useState(false)
  const [mobileSearchInput, setMobileSearchInput] = useState(search ?? '')
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const mobileFilterRef = useRef<HTMLDivElement>(null)
  const mobileDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [addStaffModalOpen, setAddStaffModalOpen] = useState(false)
  const [staffDeleteModalOpen, setStaffDeleteModalOpen] = useState(false)
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null)
  const [pendingDelete, setPendingDelete] = useState<{ role: string; phone: string } | null>(null)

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
      if (!mobileFilterRef.current?.contains(e.target as Node)) setMobileExpanded(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [mobileExpanded])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement).isContentEditable
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        if (detailModalOpen || addStaffModalOpen) return
        e.preventDefault()
        if (!isMobile) setFilterModalOpen(true)
        return
      }
      if (e.key === 'Backspace' && !filterModalOpen && !detailModalOpen && !addStaffModalOpen && !isTyping) {
        setSearch(undefined)
        setPage(0)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [filterModalOpen, detailModalOpen, addStaffModalOpen, isMobile])

  const filtered = useMemo(() => {
    let result = allStaff
    if (search) {
      const q = search.toLowerCase()
      result = result.filter(
        (s) => s.name?.toLowerCase().includes(q) || s.email?.toLowerCase().includes(q)
      )
    }
    if (role !== undefined) {
      result = result.filter((s) => s.role === role)
    }
    if (isActive !== undefined) {
      result = result.filter((s) => s.is_active === isActive)
    }
    return result
  }, [allStaff, search, role, isActive])

  const hasFilter = search !== undefined || role !== undefined || isActive !== undefined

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
    setRole(undefined)
    setIsActive(undefined)
    setMobileSearchInput('')
    setPage(0)
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))

  const pageItems = useMemo(
    () => filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [filtered, page]
  )

  const openDetail = (staff: StaffMember) => {
    setSelectedStaff(staff)
    setDetailModalOpen(true)
  }

  // 알림(종모양)에서 "직원 OO님을 추가했어요" 클릭해서 들어왔을 때 바로 상세 모달을 열어줌
  useFocusTarget(allStaff, (s) => s.shop_user_id, openDetail)

  const staffColDefs: ColDef<StaffMember>[] = [
    {
      headerName: '#',
      width: 56,
      pinned: 'left',
      resizable: false,
      sortable: false,
      valueGetter: (p) => (p.node?.rowIndex ?? 0) + 1 + page * PAGE_SIZE,
    },
    {
      field: 'name',
      headerName: '이름',
      flex: 1,
      cellRenderer: (p: { data: StaffMember }) => p.data.name,
    },
    { field: 'email', headerName: '이메일', flex: 2 },
    {
      field: 'role',
      headerName: '역할',
      flex: 1,
      cellRenderer: (p: { value: string }) => {
        const cls = p.value === 'OWNER' ? styles.roleBadgeOwner : p.value === 'MANAGER' ? styles.roleBadgeManager : styles.roleBadgeStaff
        return <span className={`${styles.roleBadge} ${cls}`}>{p.value === 'OWNER' && <span className={styles.badgeStar}>★</span>}{roleLabel[p.value] ?? p.value}</span>
      },
    },
    {
      field: 'created_at',
      headerName: '생성일',
      flex: 1,
      valueFormatter: (p) => formatDate(p.value),
    },
    {
      field: 'is_active',
      headerName: '상태',
      flex: 1,
      cellRenderer: (p: { value: boolean }) => (
        <StatusBadge label={p.value ? '활성' : '비활성'} variant={p.value ? 'success' : 'neutral'} />
      ),
    },
    {
      field: 'created_by_name',
      headerName: '등록자',
      flex: 1,
      valueFormatter: (p) => p.value || '-',
    },
    {
      field: 'updated_by_name',
      headerName: '수정자',
      flex: 1,
      valueFormatter: (p) => p.value || '-',
    },
    {
      headerName: '',
      width: 80,
      resizable: false,
      cellRenderer: (p: { data: StaffMember }) => (
        <button className={styles.detailBtn} onClick={() => openDetail(p.data)}>
          <MdSearch size={16} />
        </button>
      ),
    },
  ]

  const renderCards = () =>
    pageItems.map((s) => (
      <div key={s.shop_user_id} className={styles.card}>
        <div className={styles.cardHeader}>
          <div className={styles.cardLeft}>
            <span className={styles.cardName}>{s.name}</span>
            <span className={`${styles.roleBadge} ${s.role === 'OWNER' ? styles.roleBadgeOwner : s.role === 'MANAGER' ? styles.roleBadgeManager : styles.roleBadgeStaff}`}>{roleLabel[s.role] ?? s.role}</span>
          </div>
          <button className={styles.detailBtn} onClick={() => openDetail(s)}>
            <MdSearch size={16} />
          </button>
        </div>
        <div className={styles.cardBody}>
          <div className={styles.cardRow}>
            <span className={styles.cardLabel}>이메일</span>
            <span className={styles.cardValue}>{s.email}</span>
          </div>
          <div className={styles.cardRow}>
            <span className={styles.cardLabel}>생성일</span>
            <span className={styles.cardValue}>{formatDate(s.created_at)}</span>
          </div>
          <div className={styles.cardRow}>
            <span className={styles.cardLabel}>상태</span>
            <StatusBadge label={s.is_active ? '활성' : '비활성'} variant={s.is_active ? 'success' : 'neutral'} />
          </div>
          <div className={styles.cardRow}>
            <span className={styles.cardLabel}>등록자 / 수정자</span>
            <span className={styles.cardValue}>
              {s.created_by_name || '-'} / {s.updated_by_name || '-'}
            </span>
          </div>
        </div>
      </div>
    ))

  if (isLoading) {
    return (
      <div className={styles.pageLoader}>
        <Spinner />
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <AdminPageHeader
        title="직원 관리"
        subtitle={
          staffLimit === Infinity
            ? `총 ${filtered.length}명의 직원가 등록되어 있습니다`
            : `총 ${filtered.length}명의 직원가 등록되어 있습니다 (현재 ${activeStaffCount} / 최대 ${staffLimit}명)`
        }
        hasFilter={hasFilter}
        onFilterOpen={() => setFilterModalOpen(true)}
        onFilterReset={resetFilter}
      >
        <button
          className={styles.addBtn}
          onClick={() => setAddStaffModalOpen(true)}
          disabled={staffLimitReached}
          title={staffLimitReached ? `플랜 최대 직원 수(${staffLimit}명)를 초과했어요` : undefined}
        >
          <MdAdd size={18} />
          직원 추가
        </button>
      </AdminPageHeader>

      {isMobile && (
        <div ref={mobileFilterRef} className={styles.mobileFilter}>
          <div
            className={`${styles.mobileFilterPanel} ${mobileExpanded ? styles.mobileFilterPanelOpen : ''} ${hasFilter ? styles.mobileFilterPanelActive : ''}`}
          >
            <MdSearch size={18} className={styles.mobileFilterIcon} />
            <input
              className={styles.mobileFilterInput}
              placeholder="이름, 이메일로 검색..."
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
              className={`${styles.mobileExpandToggle} ${role !== undefined ? styles.mobileExpandToggleActive : ''}`}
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
                <span className={styles.mobileExpandLabel}>역할</span>
                <div className={styles.mobileStatusChips}>
                  {ROLE_OPTIONS.map((opt) => (
                    <button
                      key={String(opt.value)}
                      className={`${styles.mobileStatusChip} ${role === opt.value ? styles.mobileStatusChipActive : ''}`}
                      onClick={() => { setRole(opt.value); setPage(0) }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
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

      <DataGrid
        rowData={pageItems}
        columnDefs={staffColDefs}
        fixedRows={PAGE_SIZE}
        isFetching={isFetching}
      />
      <div className={styles.cardList}>{renderCards()}</div>

      <div className={styles.desktopPagination}>
        <Pagination page={page} totalPages={totalPages} total={filtered.length} onChange={setPage} />
      </div>

      {isMobile && (
        <div
          className={styles.mobilePaginationBar}
          style={isTrulyMobile ? {} : { left: sidebarOpen ? '270px' : '64px' }}
        >
          <Pagination page={page} totalPages={totalPages} total={filtered.length} onChange={setPage} />
        </div>
      )}

      <StaffDetailModal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        staff={selectedStaff}
        onSave={(id, newName, newRole, newPhone, newIsActive) => {
          updateMut.mutate(
            { id, name: newName, role: newRole, phone: newPhone, isActive: newIsActive },
            { onSuccess: () => setDetailModalOpen(false) }
          )
        }}
        onRequestDelete={(role, phone) => {
          setPendingDelete({ role, phone })
          setDetailModalOpen(false)
          setStaffDeleteModalOpen(true)
        }}
        onResetPassword={(id) => resetPasswordMut.mutate(id, { onSuccess: (updated) => setSelectedStaff(updated) })}
        resetPasswordPending={resetPasswordMut.isPending}
      />

      <AddStaffModal
        isOpen={addStaffModalOpen}
        onClose={() => setAddStaffModalOpen(false)}
        userId={userId}
      />

      <StaffDeleteModal
        isOpen={staffDeleteModalOpen}
        onClose={() => setStaffDeleteModalOpen(false)}
        staffName={selectedStaff?.name}
        onConfirm={() => {
          if (!selectedStaff || !pendingDelete) return
          const { shop_user_id: id } = selectedStaff
          const { role, phone } = pendingDelete
          // 삭제는 비활성 상태여야만 가능 -> 토글만 하고 아직 저장 안 했어도 여기서 같이 처리
          updateMut.mutate(
            { id, name: selectedStaff.name, role, phone, isActive: false },
            {
              onSuccess: () => {
                deleteMut.mutate(id, { onSuccess: () => setStaffDeleteModalOpen(false) })
              },
            }
          )
        }}
      />

      {!isMobile && (
        <FilterPanel
          isOpen={filterModalOpen}
          onClose={() => setFilterModalOpen(false)}
          searchPlaceholder="이름, 이메일로 검색..."
          searchValue={search}
          onSearchChange={(v) => { setSearch(v); setPage(0) }}
          bubbles={[
            {
              label: '역할',
              value: role,
              options: ROLE_OPTIONS.map((o) => ({ ...o, value: o.value })),
              onChange: (v) => { setRole(v as typeof role); setPage(0) },
            },
            {
              label: '상태',
              value: isActive,
              options: STATUS_OPTIONS.map((o) => ({ ...o, value: o.value })),
              onChange: (v) => { setIsActive(v as typeof isActive); setPage(0) },
            },
          ]}
        />
      )}
    </div>
  )
}
