import type { ColDef } from 'ag-grid-community'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MdAdd, MdCheck, MdClose, MdDelete, MdEdit, MdSearch } from 'react-icons/md'
import FilterPanel from '../../../components/admin/FilterPanel.tsx'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import Pagination from '../../../components/ui/pagination/Pagination.tsx'
import {
  useApproveStaff,
  useRejectStaff,
  useRemoveStaff,
  useStaff,
  useUpdateStaffColor,
  useUpdateStaffRole,
} from '../../../features/staff/api/useStaff.ts'
import type { StaffMember } from '../../../features/staff/types.ts'
import {
  useStaffVacations,
  useUpsertStaffVacation,
  useDeleteStaffVacation,
} from '../../../features/settings/api/useStaffVacations.ts'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import { useUIStore } from '../../../store/uiStore.ts'
import { formatDate } from '../../../utils/format.ts'
import { roleLabel } from '../../../utils/roleLabel.ts'
import StaffDetailModal from './StaffDetailModal.tsx'
import StaffInviteModal from './StaffInviteModal.tsx'
import styles from './StaffPage.module.css'

const PAGE_SIZE = 16

const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'] as const

type Tab = 'active' | 'pending' | 'vacation'

export default function StaffPage() {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const isMobile = useIsMobile(1279)
  const isTrulyMobile = useIsMobile(767)
  const { sidebarOpen } = useUIStore()

  const activeShopRole = user ? getActiveShop(user)?.role : undefined
  const canEditColor = activeShopRole === 'OWNER' || activeShopRole === 'MANAGER'

  const { data: allStaff = [], isLoading, isFetching } = useStaff(userId)

  const approveMut = useApproveStaff(userId)
  const rejectMut = useRejectStaff(userId)
  const updateRoleMut = useUpdateStaffRole(userId)
  const updateColorMut = useUpdateStaffColor(userId)
  const removeMut = useRemoveStaff(userId)

  const [activeTab, setActiveTab] = useState<Tab>('active')
  const [activePage, setActivePage] = useState(0)
  const [pendingPage, setPendingPage] = useState(0)
  const [search, setSearch] = useState<string | undefined>()
  const [filterModalOpen, setFilterModalOpen] = useState(false)
  const [mobileSearchInput, setMobileSearchInput] = useState('')
  const mobileFilterRef = useRef<HTMLDivElement>(null)
  const mobileDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [inviteModalOpen, setInviteModalOpen] = useState(false)
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null)

  const { data: vacations = [] } = useStaffVacations(userId)
  const upsertVacationMut = useUpsertStaffVacation(userId)
  const deleteVacationMut = useDeleteStaffVacation(userId)
  const [addingVacation, setAddingVacation] = useState(false)
  const [newVacStaff, setNewVacStaff] = useState('')
  const [newVacDate, setNewVacDate] = useState('')
  const [newVacReason, setNewVacReason] = useState('')
  const [editingVacId, setEditingVacId] = useState<string | null>(null)
  const [editingVacReason, setEditingVacReason] = useState('')

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement).isContentEditable
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault()
        if (!isMobile) setFilterModalOpen(true)
        return
      }
      if (e.key === 'Backspace' && !filterModalOpen && !detailModalOpen && !inviteModalOpen && !isTyping) {
        setSearch(undefined)
        setActivePage(0)
        setPendingPage(0)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [filterModalOpen, detailModalOpen, inviteModalOpen, isMobile])

  const filtered = useMemo(() => {
    if (!search) return allStaff
    const q = search.toLowerCase()
    return allStaff.filter(
      (s) => s.user_name?.toLowerCase().includes(q) || s.user_email?.toLowerCase().includes(q)
    )
  }, [allStaff, search])

  const activeList = filtered.filter((s) => s.status === 'active')
  const pendingList = filtered.filter((s) => s.status === 'pending')

  const hasFilter = search !== undefined

  const handleMobileSearchChange = (value: string) => {
    setMobileSearchInput(value)
    if (mobileDebounceRef.current) clearTimeout(mobileDebounceRef.current)
    mobileDebounceRef.current = setTimeout(() => {
      setSearch(value.trim() || undefined)
      setActivePage(0)
      setPendingPage(0)
    }, 300)
  }

  const resetFilter = () => {
    setSearch(undefined)
    setMobileSearchInput('')
    setActivePage(0)
    setPendingPage(0)
  }

  const activeTotalPages = Math.max(1, Math.ceil(activeList.length / PAGE_SIZE))
  const pendingTotalPages = Math.max(1, Math.ceil(pendingList.length / PAGE_SIZE))

  const activePageItems = useMemo(
    () => activeList.slice(activePage * PAGE_SIZE, (activePage + 1) * PAGE_SIZE),
    [activeList, activePage]
  )
  const pendingPageItems = useMemo(
    () => pendingList.slice(pendingPage * PAGE_SIZE, (pendingPage + 1) * PAGE_SIZE),
    [pendingList, pendingPage]
  )

  const openDetail = (staff: StaffMember) => {
    setSelectedStaff(staff)
    setDetailModalOpen(true)
  }

  const staffColDefs: ColDef<StaffMember>[] = [
    {
      field: 'user_name',
      headerName: '이름',
      flex: 1,
      cellRenderer: (p: { data: StaffMember }) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: p.data.color ?? '#e5e7eb', display: 'inline-block', flexShrink: 0, border: '1px solid rgba(0,0,0,0.08)' }} />
          {p.data.user_name}
        </div>
      ),
    },
    { field: 'user_email', headerName: '이메일', flex: 2 },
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
      field: 'joined_at',
      headerName: '입사일',
      flex: 1,
      valueFormatter: (p) => formatDate(p.value),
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

  const pendingColDefs: ColDef<StaffMember>[] = [
    { field: 'user_name', headerName: '이름', flex: 1 },
    { field: 'user_email', headerName: '이메일', flex: 2 },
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
      headerName: '처리',
      width: 120,
      resizable: false,
      cellRenderer: (p: { data: StaffMember }) => (
        <div className={styles.pendingBtns}>
          <button className={styles.approveBtn} onClick={() => approveMut.mutate(p.data.id)}>
            <MdCheck size={16} />
          </button>
          <button className={styles.rejectBtn} onClick={() => rejectMut.mutate(p.data.id)}>
            <MdClose size={16} />
          </button>
        </div>
      ),
    },
  ]

  const renderActiveCards = () =>
    activePageItems.map((s) => (
      <div key={s.id} className={styles.card}>
        <div className={styles.cardHeader}>
          <div className={styles.cardLeft}>
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: s.color ?? '#e5e7eb', display: 'inline-block', flexShrink: 0, border: '1px solid rgba(0,0,0,0.08)' }} />
            <span className={styles.cardName}>{s.user_name}</span>
            <span className={`${styles.roleBadge} ${s.role === 'OWNER' ? styles.roleBadgeOwner : s.role === 'MANAGER' ? styles.roleBadgeManager : styles.roleBadgeStaff}`}>{roleLabel[s.role] ?? s.role}</span>
          </div>
          <button className={styles.detailBtn} onClick={() => openDetail(s)}>
            <MdSearch size={16} />
          </button>
        </div>
        <div className={styles.cardBody}>
          <div className={styles.cardRow}>
            <span className={styles.cardLabel}>이메일</span>
            <span className={styles.cardValue}>{s.user_email}</span>
          </div>
          <div className={styles.cardRow}>
            <span className={styles.cardLabel}>입사일</span>
            <span className={styles.cardValue}>{formatDate(s.joined_at)}</span>
          </div>
        </div>
      </div>
    ))

  const renderPendingCards = () =>
    pendingPageItems.length === 0 ? (
      <p className={styles.empty}>승인 대기 중인 직원가 없습니다</p>
    ) : (
      pendingPageItems.map((s) => (
        <div key={s.id} className={styles.card}>
          <div className={styles.cardHeader}>
            <div className={styles.cardLeft}>
              <span className={styles.cardName}>{s.user_name}</span>
              <span className={`${styles.roleBadge} ${s.role === 'OWNER' ? styles.roleBadgeOwner : s.role === 'MANAGER' ? styles.roleBadgeManager : styles.roleBadgeStaff}`}>{s.role === 'OWNER' && <span className={styles.badgeStar}>★</span>}{roleLabel[s.role] ?? s.role}</span>
            </div>
            <div className={styles.pendingBtns}>
              <button className={styles.approveBtn} onClick={() => approveMut.mutate(s.id)}>
                <MdCheck size={16} />
              </button>
              <button className={styles.rejectBtn} onClick={() => rejectMut.mutate(s.id)}>
                <MdClose size={16} />
              </button>
            </div>
          </div>
          <div className={styles.cardBody}>
            <div className={styles.cardRow}>
              <span className={styles.cardLabel}>이메일</span>
              <span className={styles.cardValue}>{s.user_email}</span>
            </div>
          </div>
        </div>
      ))
    )

  if (isLoading) {
    return (
      <div className={styles.pageLoader}>
        <Spinner />
      </div>
    )
  }

  const currentPage = activeTab === 'active' ? activePage : pendingPage
  const currentTotalPages = activeTab === 'active' ? activeTotalPages : pendingTotalPages
  const currentTotal = activeTab === 'active' ? activeList.length : pendingList.length
  const onPageChange = activeTab === 'active' ? setActivePage : setPendingPage

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>직원 관리</h1>
          <p className={styles.subtitle}>
            {activeTab === 'active'
              ? `총 ${activeList.length}명의 직원가 등록되어 있습니다`
              : `${pendingList.length}명이 승인 대기 중입니다`}
          </p>
        </div>
        {activeTab !== 'vacation' ? (
          <button className={styles.addBtn} onClick={() => setInviteModalOpen(true)}>
            <MdAdd size={18} />
            초대 링크 생성
          </button>
        ) : (
          <button className={styles.addBtn} onClick={() => setAddingVacation(true)}>
            <MdAdd size={18} />
            휴무일 추가
          </button>
        )}
      </div>

      {isMobile && activeTab !== 'vacation' && (
        <div ref={mobileFilterRef} className={styles.mobileFilter}>
          <div className={`${styles.mobileFilterPanel} ${hasFilter ? styles.mobileFilterPanelActive : ''}`}>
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
          </div>
        </div>
      )}

      <div className={styles.tabs}>
        <button
          className={`${styles.tab} ${activeTab === 'active' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('active')}
        >
          직원 목록
          <span className={styles.tabCount}>{activeList.length}</span>
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'pending' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('pending')}
        >
          승인 대기
          {pendingList.length > 0 && (
            <span className={styles.tabBadge}>{pendingList.length}</span>
          )}
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'vacation' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('vacation')}
        >
          직원 휴무일
          {vacations.length > 0 && (
            <span className={styles.tabCount}>{vacations.length}</span>
          )}
        </button>
      </div>

      {activeTab === 'active' && (
        <>
          <DataGrid
            rowData={activePageItems}
            columnDefs={staffColDefs}
            fixedRows={PAGE_SIZE}
            isFetching={isFetching}
          />
          <div className={styles.cardList}>{renderActiveCards()}</div>
        </>
      )}

      {activeTab === 'pending' && (
        <>
          <DataGrid
            rowData={pendingPageItems}
            columnDefs={pendingColDefs}
            fixedRows={PAGE_SIZE}
            isFetching={isFetching}
          />
          <div className={styles.cardList}>{renderPendingCards()}</div>
        </>
      )}

      {activeTab === 'vacation' && (
        <div className={styles.vacationSection}>
          <p className={styles.vacationDesc}>직원별 휴무일을 지정합니다. 예약 캘린더에 반영됩니다.</p>

          {vacations.length === 0 && !addingVacation && (
            <p className={styles.empty}>등록된 직원 휴무일이 없습니다</p>
          )}

          {vacations.length > 0 && (
            <div className={styles.vacationList}>
              {vacations.map((v) => {
                const d = new Date(v.date + 'T00:00:00')
                const dateLabel = `${d.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })} (${DAY_LABELS[d.getDay()]})`
                return (
                  <div key={v.id} className={styles.vacationRow}>
                    <span className={styles.vacationStaff}>{v.staff_name}</span>
                    <span className={styles.vacationDate}>{dateLabel}</span>
                    {editingVacId === v.id ? (
                      <input
                        className={styles.vacationReasonInput}
                        value={editingVacReason}
                        onChange={(e) => setEditingVacReason(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            upsertVacationMut.mutate(
                              { staff_id: v.staff_id, date: v.date, reason: editingVacReason.trim() },
                              { onSuccess: () => { setEditingVacId(null); setEditingVacReason('') } }
                            )
                          }
                        }}
                        autoFocus
                      />
                    ) : (
                      <span className={styles.vacationReason}>{v.reason || '-'}</span>
                    )}
                    <div className={styles.vacationActions}>
                      {editingVacId === v.id ? (
                        <>
                          <button
                            className={`${styles.vacationBtn} ${styles.vacationBtnConfirm}`}
                            onClick={() => upsertVacationMut.mutate(
                              { staff_id: v.staff_id, date: v.date, reason: editingVacReason.trim() },
                              { onSuccess: () => { setEditingVacId(null); setEditingVacReason('') } }
                            )}
                          >
                            <MdCheck size={15} />
                          </button>
                          <button className={styles.vacationBtn} onClick={() => setEditingVacId(null)}>
                            <MdClose size={15} />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            className={styles.vacationBtn}
                            onClick={() => { setEditingVacId(v.id); setEditingVacReason(v.reason) }}
                          >
                            <MdEdit size={15} />
                          </button>
                          <button
                            className={`${styles.vacationBtn} ${styles.vacationBtnDelete}`}
                            onClick={() => deleteVacationMut.mutate({ staffId: v.staff_id, date: v.date })}
                            disabled={deleteVacationMut.isPending}
                          >
                            <MdDelete size={15} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {addingVacation ? (
            <div className={styles.vacationAddRow}>
              <select
                className={styles.vacationAddSelect}
                value={newVacStaff}
                onChange={(e) => setNewVacStaff(e.target.value)}
              >
                <option value="">직원 선택</option>
                {activeList.map((s) => (
                  <option key={s.id} value={s.id}>{s.user_name}</option>
                ))}
              </select>
              <input
                className={styles.vacationAddDate}
                type="date"
                value={newVacDate}
                onChange={(e) => setNewVacDate(e.target.value)}
              />
              <input
                className={styles.vacationAddReason}
                type="text"
                placeholder="사유 (선택)"
                value={newVacReason}
                onChange={(e) => setNewVacReason(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newVacStaff && newVacDate) {
                    upsertVacationMut.mutate(
                      { staff_id: newVacStaff, date: newVacDate, reason: newVacReason.trim() },
                      { onSuccess: () => { setNewVacStaff(''); setNewVacDate(''); setNewVacReason(''); setAddingVacation(false) } }
                    )
                  }
                }}
              />
              <div className={styles.vacationActions}>
                <button
                  className={`${styles.vacationBtn} ${styles.vacationBtnConfirm}`}
                  disabled={!newVacStaff || !newVacDate || upsertVacationMut.isPending}
                  onClick={() => upsertVacationMut.mutate(
                    { staff_id: newVacStaff, date: newVacDate, reason: newVacReason.trim() },
                    { onSuccess: () => { setNewVacStaff(''); setNewVacDate(''); setNewVacReason(''); setAddingVacation(false) } }
                  )}
                >
                  <MdCheck size={15} />
                </button>
                <button className={styles.vacationBtn} onClick={() => { setAddingVacation(false); setNewVacStaff(''); setNewVacDate(''); setNewVacReason('') }}>
                  <MdClose size={15} />
                </button>
              </div>
            </div>
          ) : (
            <button className={styles.vacationAddTrigger} onClick={() => setAddingVacation(true)}>
              <MdAdd size={16} />
              휴무일 추가
            </button>
          )}
        </div>
      )}

      {activeTab !== 'vacation' && (
        <div className={styles.desktopPagination}>
          <Pagination
            page={currentPage}
            totalPages={currentTotalPages}
            total={currentTotal}
            onChange={onPageChange}
          />
        </div>
      )}

      {isMobile && activeTab !== 'vacation' && (
        <div
          className={styles.mobilePaginationBar}
          style={isTrulyMobile ? {} : { left: sidebarOpen ? '270px' : '64px' }}
        >
          <Pagination
            page={currentPage}
            totalPages={currentTotalPages}
            total={currentTotal}
            onChange={onPageChange}
          />
        </div>
      )}

      <StaffDetailModal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        staff={selectedStaff}
        canEditColor={canEditColor}
        onSave={(id, role, color) => {
          updateRoleMut.mutate({ id, role })
          if (color !== (selectedStaff?.color ?? '#6366f1')) {
            updateColorMut.mutate({ id, color })
          }
          setDetailModalOpen(false)
        }}
        onRemove={(id) => {
          removeMut.mutate(id)
          setDetailModalOpen(false)
        }}
      />

      <StaffInviteModal
        isOpen={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
      />

      {!isMobile && (
        <FilterPanel
          isOpen={filterModalOpen}
          onClose={() => setFilterModalOpen(false)}
          searchPlaceholder="이름, 이메일로 검색..."
          searchValue={search}
          onSearchChange={(v) => { setSearch(v); setActivePage(0); setPendingPage(0) }}
        />
      )}
    </div>
  )
}
