import type { ColDef } from 'ag-grid-community'
import { useState } from 'react'
import { MdSearch } from 'react-icons/md'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import { useUsers } from '../../../features/admin/users/api/useUsers.ts'
import type { User } from '../../../features/admin/users/types.ts'
import { roleLabel } from '../../../utils/roleLabel.ts'
import UserFormModal from './UserFormModal.tsx'
import styles from './UsersPage.module.css'

const providerLabel: Record<string, string> = {
  EMAIL: '이메일',
  GOOGLE: 'Google',
  KAKAO: 'Kakao',
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('ko-KR')
}

const ROLE_OPTIONS = [
  { value: '', label: '전체 역할' },
  { value: 'SUPER_ADMIN', label: '운영자' },
  { value: 'OWNER', label: '관리자' },
  { value: 'MANAGER', label: '매니저' },
  { value: 'STAFF', label: '스태프' },
]

export default function UsersPage() {
  const [page, setPage] = useState(0)
  const size = 20
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [detailUser, setDetailUser] = useState<User | null>(null)
  const [modalOpen, setModalOpen] = useState(false)

  const { data, isLoading } = useUsers(page, size, search || undefined, roleFilter || undefined)
  const users = data?.items ?? []
  const total = data?.total ?? 0

  const colDefs: ColDef<User>[] = [
    { field: 'name', headerName: '이름', flex: 1 },
    { field: 'email', headerName: '이메일', flex: 2 },
    { field: 'phone', headerName: '전화번호', flex: 1 },
    {
      field: 'role',
      headerName: '역할',
      flex: 1,
      valueFormatter: (p) => roleLabel[p.value as User['role']] ?? p.value,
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
      field: 'shop_name',
      headerName: '매장',
      flex: 1,
      valueFormatter: (p) => p.value ?? '-',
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
  ]

  const handleSearch = () => {
    setSearch(searchInput)
    setPage(0)
  }

  const handleRoleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setRoleFilter(e.target.value)
    setPage(0)
  }

  if (isLoading) return <div className={styles.pageLoader}><Spinner /></div>

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>사용자 관리</h1>
          <p className={styles.subtitle}>총 {total}명의 사용자가 등록되어 있습니다</p>
        </div>
      </div>

      <div className={styles.filterRow}>
        <div className={styles.searchBox}>
          <input
            className={styles.searchInput}
            type="text"
            placeholder="이름 또는 이메일 검색"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          />
          <button className={styles.searchBtn} onClick={handleSearch}>
            <MdSearch size={18} />
          </button>
        </div>
        <select className={styles.roleSelect} value={roleFilter} onChange={handleRoleChange}>
          {ROLE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      {/* PC: AG Grid */}
      <DataGrid
        rowData={users}
        columnDefs={colDefs}
        pagination
      />

      {/* 모바일: 카드 */}
      <div className={styles.cardList}>
        {users.map((user) => (
          <div key={user.id} className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.cardLeft}>
                <span className={styles.cardName}>{user.name}</span>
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
                <span className={styles.cardLabel}>전화번호</span>
                <span className={styles.cardValue}>{user.phone || '-'}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>역할</span>
                <span className={styles.cardValue}>{roleLabel[user.role] ?? user.role}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>로그인</span>
                <span className={styles.cardValue}>{providerLabel[user.provider] ?? user.provider}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>매장</span>
                <span className={styles.cardValue}>{user.shop_name ?? '-'}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>가입일</span>
                <span className={styles.cardValue}>{formatDate(user.created_at)}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <UserFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        user={detailUser}
      />
    </div>
  )
}
