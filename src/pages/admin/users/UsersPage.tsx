import type {
  ColDef,
  GridReadyEvent,
  RowSelectedEvent,
} from 'ag-grid-community'
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import { useCallback, useRef, useState } from 'react'
import { MdAdd, MdDelete, MdSearch } from 'react-icons/md'
import UserDeleteModal from './UserDeleteModal.tsx'
import UserFormModal from './UserFormModal.tsx'
import styles from './UsersPage.module.css'

ModuleRegistry.registerModules([AllCommunityModule])

export interface User {
  user_id: string
  name: string
  email: string
  phone: string
  role: 'BRAND_OWNER' | 'MANAGER' | 'STAFF'
  login_type: 'EMAIL' | 'GOOGLE' | 'GITHUB'
  brand_name?: string
  shop_name?: string
  is_active: boolean
  created_at: string
}

export const roleLabel: Record<User['role'], string> = {
  BRAND_OWNER: '관리자',
  MANAGER: '매니저',
  STAFF: '스태프',
}

export const loginTypeLabel: Record<User['login_type'], string> = {
  EMAIL: '이메일',
  GOOGLE: 'Google',
  GITHUB: 'GitHub',
}

const dummyUsers: User[] = [
  {
    user_id: '1',
    name: '김철수',
    email: 'kim@example.com',
    phone: '010-1234-5678',
    role: 'BRAND_OWNER',
    login_type: 'EMAIL',
    brand_name: '헤어샵 강남',
    shop_name: '강남본점',
    is_active: true,
    created_at: '2025-01-01',
  },
  {
    user_id: '2',
    name: '이영희',
    email: 'lee@example.com',
    phone: '010-2345-6789',
    role: 'MANAGER',
    login_type: 'GOOGLE',
    brand_name: '뷰티살롱',
    shop_name: '홍대점',
    is_active: true,
    created_at: '2025-02-01',
  },
  {
    user_id: '3',
    name: '박민준',
    email: 'park@example.com',
    phone: '010-3456-7890',
    role: 'STAFF',
    login_type: 'GITHUB',
    brand_name: '네일아트',
    shop_name: undefined,
    is_active: false,
    created_at: '2025-03-01',
  },
]

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('ko-KR')
}

export default function UsersPage() {
  const gridRef = useRef<AgGridReact>(null)
  const [users, setUsers] = useState<User[]>(dummyUsers)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [formModalOpen, setFormModalOpen] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [deletingUser, setDeletingUser] = useState<User | null>(null)

  const colDefs: ColDef<User>[] = [
    {
      checkboxSelection: true,
      headerCheckboxSelection: true,
      width: 48,
      resizable: false,
      pinned: 'left',
    },
    { field: 'name', headerName: '이름', flex: 1 },
    { field: 'email', headerName: '이메일', flex: 2 },
    { field: 'phone', headerName: '전화번호', flex: 1 },
    {
      field: 'role',
      headerName: '역할',
      flex: 1,
      valueFormatter: (p) => roleLabel[p.value as User['role']],
    },
    {
      field: 'login_type',
      headerName: '로그인',
      width: 100,
      valueFormatter: (p) => loginTypeLabel[p.value as User['login_type']],
    },
    {
      field: 'is_active',
      headerName: '상태',
      width: 100,
      cellRenderer: (p: { value: boolean }) => (
        <span className={p.value ? styles.badgeActive : styles.badgeInactive}>
          {p.value ? '활성' : '비활성'}
        </span>
      ),
    },
    {
      field: 'brand_name',
      headerName: '브랜드',
      flex: 1,
      valueFormatter: (p) => p.value ?? '-',
    },
    {
      field: 'shop_name',
      headerName: '샵',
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
            setEditingUser(p.data)
            setFormModalOpen(true)
          }}
        >
          <MdSearch size={16} />
        </button>
      ),
    },
  ]

  const onGridReady = (e: GridReadyEvent) => {
    e.api.sizeColumnsToFit()
  }

  const onRowSelected = useCallback((e: RowSelectedEvent<User>) => {
    const selected = e.api.getSelectedRows().map((r) => r.user_id)
    setSelectedIds(selected)
  }, [])

  const handleAdd = () => {
    setEditingUser(null)
    setFormModalOpen(true)
  }

  const handleBatchDelete = () => {
    setDeletingUser(null)
    setDeleteModalOpen(true)
  }

  const handleMobileDelete = (user: User) => {
    setDeletingUser(user)
    setDeleteModalOpen(true)
  }

  const handleFormSave = (data: Omit<User, 'user_id' | 'created_at'>) => {
    if (editingUser) {
      setUsers((prev) =>
        prev.map((u) =>
          u.user_id === editingUser.user_id ? { ...u, ...data } : u
        )
      )
    } else {
      const newUser: User = {
        ...data,
        user_id: String(Date.now()),
        created_at: new Date().toISOString(),
      }
      setUsers((prev) => [...prev, newUser])
    }
    setFormModalOpen(false)
  }

  const handleDeleteConfirm = () => {
    if (deletingUser) {
      setUsers((prev) => prev.filter((u) => u.user_id !== deletingUser.user_id))
    } else {
      setUsers((prev) => prev.filter((u) => !selectedIds.includes(u.user_id)))
      setSelectedIds([])
    }
    setDeleteModalOpen(false)
  }

  const deleteCount = deletingUser ? 1 : selectedIds.length

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>사용자 관리</h1>
          <p className={styles.subtitle}>사용자 계정을 생성하고 관리합니다</p>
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
            사용자 추가
          </button>
        </div>
      </div>

      {/* PC: AG Grid */}
      <div className={`${styles.gridWrap} ag-theme-quartz`}>
        <AgGridReact
          ref={gridRef}
          rowData={users}
          columnDefs={colDefs}
          rowSelection="multiple"
          onRowSelected={onRowSelected}
          onGridReady={onGridReady}
          domLayout="autoHeight"
          suppressRowClickSelection
        />
      </div>

      {/* 모바일: 카드 */}
      <div className={styles.cardList}>
        {users.map((user) => (
          <div key={user.user_id} className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.cardLeft}>
                <span className={styles.cardName}>{user.name}</span>
                <span
                  className={
                    user.is_active ? styles.badgeActive : styles.badgeInactive
                  }
                >
                  {user.is_active ? '활성' : '비활성'}
                </span>
              </div>
              <div className={styles.cardBtns}>
                <button
                  className={styles.editBtn}
                  onClick={() => {
                    setEditingUser(user)
                    setFormModalOpen(true)
                  }}
                >
                  <MdSearch size={16} />
                </button>
                <button
                  className={styles.deleteBtnSm}
                  onClick={() => handleMobileDelete(user)}
                >
                  <MdDelete size={16} />
                </button>
              </div>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>이메일</span>
                <span className={styles.cardValue}>{user.email}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>전화번호</span>
                <span className={styles.cardValue}>{user.phone}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>역할</span>
                <span className={styles.cardValue}>{roleLabel[user.role]}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>로그인</span>
                <span className={styles.cardValue}>
                  {loginTypeLabel[user.login_type]}
                </span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>브랜드</span>
                <span className={styles.cardValue}>
                  {user.brand_name ?? '-'}
                </span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>샵</span>
                <span className={styles.cardValue}>
                  {user.shop_name ?? '-'}
                </span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>가입일</span>
                <span className={styles.cardValue}>
                  {formatDate(user.created_at)}
                </span>
              </div>
            </div>
          </div>
        ))}

        <button className={styles.fab} onClick={handleAdd}>
          <MdAdd size={24} />
        </button>
      </div>

      <UserFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        user={editingUser}
        onSave={handleFormSave}
      />

      <UserDeleteModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
        count={deleteCount}
        userName={deletingUser?.name}
      />
    </div>
  )
}
