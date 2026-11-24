import { useQueryClient } from '@tanstack/react-query'
import type { ColDef } from 'ag-grid-community'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { MdClose, MdKeyboardArrowDown, MdSearch } from 'react-icons/md'
import { qk } from '../../../api/queryKeys.ts'
import AdminPageHeader from '../../../components/admin/AdminPageHeader.tsx'
import FilterPanel from '../../../components/admin/FilterPanel.tsx'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import Pagination from '../../../components/ui/pagination/Pagination.tsx'
import { getUsers } from '../../../features/admin/users/api/users.api.ts'
import { useUsers } from '../../../features/admin/users/api/useUsers.ts'
import type { User } from '../../../features/admin/users/types.ts'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import { getPageState, savePageState } from '../../../store/pageStateStore.ts'
import { useUIStore } from '../../../store/uiStore.ts'
import { formatPhoneNumber } from '../../../utils/format.ts'
import { roleLabel } from '../../../utils/roleLabel.ts'
import UserFormModal from './UserFormModal.tsx'
import styles from '../../../styles/adminPage.module.css'

const PAGE_SIZE = 15

const providerLabel: Record<string, string> = {
  EMAIL: '이메일',
  GOOGLE: 'Google',
  KAKAO: 'Kakao',
}

const roleVariant: Record<string, 'info' | 'warning'> = {
  OWNER: 'info',
  SUPER_ADMIN: 'warning',
}

// User/ShopUser 분리 이후 플랫폼 User.role은 OWNER 또는 SUPER_ADMIN만 가능함(MANAGER/STAFF는
// ShopUser 전용 역할이라 이 화면엔 아예 나타나지 않음)
const ROLE_OPTIONS = [
  { label: '전체', value: undefined },
  { label: roleLabel.OWNER, value: 'OWNER' },
  { label: roleLabel.SUPER_ADMIN, value: 'SUPER_ADMIN' },
] as const

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('ko-KR')
}

type UsersPageState = { page: number; search?: string; role?: string; isActive?: boolean }

export default function UsersPage() {
  const location = useLocation()
  const fromPin = (location.state as { fromPin?: boolean } | null)?.fromPin === true
  const saved = fromPin ? getPageState<UsersPageState>(location.pathname) : undefined

  const isMobile = useIsMobile(1279)
  const isTrulyMobile = useIsMobile(767)
  const { sidebarOpen } = useUIStore()
  const mobileDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [page, setPage] = useState(saved?.page ?? 0)
  const [search, setSearch] = useState<string | undefined>(saved?.search)
  const [role, setRole] = useState<string | undefined>(saved?.role)
  const [isActive, setIsActive] = useState<boolean | undefined>(saved?.isActive)
  const [filterModalOpen, setFilterModalOpen] = useState(false)
  const [mobileSearchInput, setMobileSearchInput] = useState(search ?? '')
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const mobileFilterRef = useRef<HTMLDivElement>(null)

  const [detailUser, setDetailUser] = useState<User | null>(null)
  const [modalOpen, setModalOpen] = useState(false)

  // 외부에서(필터 초기화, 뒤로가기 복원 등) search가 바뀌면 모바일 입력칸도 맞춰 보여줌 —
  // 사용자가 직접 타이핑할 땐 debounce된 핸들러만 거치므로 아래 비교에 안 걸림
  const [prevSearch, setPrevSearch] = useState(search)
  if (search !== prevSearch) {
    setPrevSearch(search)
    setMobileSearchInput(search ?? '')
  }

  useEffect(() => {
    savePageState(location.pathname, { page, search, role, isActive })
  }, [page, search, role, isActive, location.pathname])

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

  const queryClient = useQueryClient()
  const { data, isLoading, isFetching } = useUsers(page, PAGE_SIZE, search, role, isActive)
  const items = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      const isTyping =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        (e.target as HTMLElement).isContentEditable

      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        if (modalOpen) return
        e.preventDefault()
        if (!isMobile) setFilterModalOpen(true)
        return
      }

      if (e.key === 'Backspace' && !filterModalOpen && !modalOpen && !isTyping) {
        setSearch(undefined)
        setRole(undefined)
        setIsActive(undefined)
        setPage(0)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [filterModalOpen, modalOpen, isMobile])

  useEffect(() => {
    if (page < totalPages - 1) {
      queryClient.prefetchQuery({
        queryKey: qk.users.list(page + 1, PAGE_SIZE, search, role, isActive),
        queryFn: () => getUsers(page + 1, PAGE_SIZE, search, role, isActive),
      })
    }
    if (page > 0) {
      queryClient.prefetchQuery({
        queryKey: qk.users.list(page - 1, PAGE_SIZE, search, role, isActive),
        queryFn: () => getUsers(page - 1, PAGE_SIZE, search, role, isActive),
      })
    }
  }, [page, totalPages, search, role, isActive, queryClient])

  const resetFilter = () => {
    setSearch(undefined)
    setRole(undefined)
    setIsActive(undefined)
    setPage(0)
  }

  const colDefs = useMemo<ColDef<User>[]>(() => [
    {
      headerName: '#',
      width: 56,
      pinned: 'left',
      resizable: false,
      sortable: false,
      valueGetter: (p) => (p.node?.rowIndex ?? 0) + 1 + page * PAGE_SIZE,
    },
    { field: 'name', headerName: '이름', width: 120 },
    { field: 'email', headerName: '이메일', flex: 2 },
    {
      field: 'phone',
      headerName: '연락처',
      flex: 1,
      valueFormatter: (p) => (p.value ? formatPhoneNumber(p.value) : '-'),
    },
    {
      field: 'role',
      headerName: '역할',
      flex: 1,
      cellRenderer: (p: { value: User['role'] }) => (
        <StatusBadge label={roleLabel[p.value] ?? p.value} variant={roleVariant[p.value] ?? 'neutral'} />
      ),
    },
    {
      field: 'provider',
      headerName: '로그인',
      width: 100,
      valueFormatter: (p) => providerLabel[p.value] ?? p.value,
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
      field: 'shops_info',
      headerName: '소속 매장',
      flex: 2,
      cellRenderer: (p: { value: string | null }) => {
        if (!p.value) return '-'
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', height: '100%' }}>
            {p.value.split(', ').map((item, i) => {
              const isOwner = item.startsWith('★')
              const label = isOwner ? item.slice(1) : item
              return (
                <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  {isOwner && <StatusBadge label="★" variant="warning" />}
                  <StatusBadge label={label} variant="neutral" />
                </span>
              )
            })}
          </div>
        )
      },
    },
    {
      field: 'created_at',
      headerName: '가입일',
      flex: 1,
      valueFormatter: (p) => formatDate(p.value),
    },
    {
      headerName: '',
      width: 80,
      resizable: false,
      cellRenderer: (p: { data: User }) => (
        <button
          className={styles.editBtn}
          onClick={() => {
            setDetailUser(p.data)
            setModalOpen(true)
          }}
        >
          <MdSearch size={16} />
        </button>
      ),
    },
  ], [page, setDetailUser, setModalOpen])

  const hasFilter = search !== undefined || role !== undefined || isActive !== undefined

  if (isLoading && !data) return (
    <div className={styles.pageLoader}>
      <Spinner />
    </div>
  )

  return (
    <div className={styles.page}>
      <AdminPageHeader
        title="사용자 관리"
        subtitle={`총 ${total}명의 사용자가 등록되어 있습니다`}
        hasFilter={hasFilter}
        onFilterOpen={() => setFilterModalOpen(true)}
        onFilterReset={resetFilter}
      />

      {/* 모바일: 인라인 필터 */}
      {isMobile && (
        <div ref={mobileFilterRef} className={styles.mobileFilter}>
          <div
            className={`${styles.mobileFilterPanel} ${mobileExpanded ? styles.mobileFilterPanelOpen : ''} ${hasFilter ? styles.mobileFilterPanelActive : ''}`}
          >
            <MdSearch size={18} className={styles.mobileFilterIcon} />
            <input
              className={styles.mobileFilterInput}
              placeholder="이름, 이메일, 연락처로 검색..."
              value={mobileSearchInput}
              onChange={(e) => handleMobileSearchChange(e.target.value)}
            />
            {hasFilter && (
              <button
                className={styles.mobileResetBtn}
                onClick={() => { resetFilter(); setMobileSearchInput('') }}
              >
                <MdClose size={14} />
              </button>
            )}
            <span className={styles.mobileFilterDivider} />
            <button
              className={`${styles.mobileExpandToggle} ${role !== undefined || isActive !== undefined ? styles.mobileExpandToggleActive : ''}`}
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
              <div className={styles.mobileExpandRow} style={{ marginTop: 10 }}>
                <span className={styles.mobileExpandLabel}>상태</span>
                <div className={styles.mobileStatusChips}>
                  {([
                    { label: '전체', value: undefined },
                    { label: '활성', value: true },
                    { label: '비활성', value: false },
                  ] as const).map((opt) => (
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
        fixedRows={PAGE_SIZE}
        isFetching={isFetching}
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
      <div className={`${styles.cardList}${isFetching ? ` ${styles.contentFading}` : ''}`}>
        {items.map((user) => (
          <div key={user.id} className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.cardLeft}>
                <span className={styles.cardName}>{user.name || user.email}</span>
                <StatusBadge
                  label={user.is_active ? '활성' : '비활성'}
                  variant={user.is_active ? 'success' : 'neutral'}
                />
              </div>
              <button
                className={styles.editBtn}
                onClick={() => {
                  setDetailUser(user)
                  setModalOpen(true)
                }}
              >
                <MdSearch size={16} />
              </button>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>이메일</span>
                <span className={styles.cardValue}>{user.email}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>연락처</span>
                <span className={styles.cardValue}>{user.phone ? formatPhoneNumber(user.phone) : '-'}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>역할</span>
                <StatusBadge label={roleLabel[user.role] ?? user.role} variant={roleVariant[user.role] ?? 'neutral'} />
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>로그인</span>
                <span className={styles.cardValue}>{providerLabel[user.provider] ?? user.provider}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>소속 매장</span>
                <span className={styles.cardValue}>{user.shops_info ?? '-'}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>가입일</span>
                <span className={styles.cardValue}>{formatDate(user.created_at)}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {!isMobile && (
        <FilterPanel
          isOpen={filterModalOpen}
          onClose={() => setFilterModalOpen(false)}
          searchPlaceholder="이름, 이메일, 연락처로 검색..."
          searchValue={search}
          onSearchChange={(v) => { setSearch(v); setPage(0) }}
          bubbles={[
            {
              label: '역할',
              value: role,
              options: [...ROLE_OPTIONS],
              onChange: (v) => { setRole(v as string | undefined); setPage(0) },
            },
            {
              label: '상태',
              value: isActive,
              options: [
                { label: '전체', value: undefined },
                { label: '활성', value: true },
                { label: '비활성', value: false },
              ],
              onChange: (v) => { setIsActive(v as boolean | undefined); setPage(0) },
            },
          ]}
        />
      )}

      <UserFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        user={detailUser}
      />
    </div>
  )
}
