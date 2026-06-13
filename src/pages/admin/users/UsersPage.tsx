import type { ColDef } from 'ag-grid-community'
import { useState } from 'react'
import { MdAdd, MdDelete, MdSearch } from 'react-icons/md'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import {
  useCreateUser,
  useDeleteUser,
  useUpdateUser,
  useUsers,
} from '../../../features/admin/users/api/useUsers.ts'
import type { User, UserInput } from '../../../features/admin/users/types.ts'
import {
  loginTypeLabel,
  roleLabel,
} from '../../../features/admin/users/types.ts'
import UserDeleteModal from './UserDeleteModal.tsx'
import UserFormModal from './UserFormModal.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import styles from './UsersPage.module.css'

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('ko-KR')
}

export default function UsersPage() {
  const { data: users = [], isLoading } = useUsers()
  const createMut = useCreateUser()
  const updateMut = useUpdateUser()
  const deleteMut = useDeleteUser()
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [formModalOpen, setFormModalOpen] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [deletingUser, setDeletingUser] = useState<User | null>(null)

  const colDefs: ColDef<User>[] = [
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
            setEditingUser(p.data)
            setFormModalOpen(true)
          }}
        >
          <MdSearch size={16} />
        </button>
      ),
    },
  ]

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

  const handleFormSave = (data: UserInput) => {
    if (editingUser) {
      updateMut.mutate({ id: editingUser.user_id, patch: data })
    } else {
      createMut.mutate(data)
    }
    setFormModalOpen(false)
  }

  const handleDeleteConfirm = () => {
    if (deletingUser) {
      deleteMut.mutate(deletingUser.user_id)
    } else {
      selectedIds.forEach((id) => deleteMut.mutate(id))
      setSelectedIds([])
    }
    setDeleteModalOpen(false)
  }

  const deleteCount = deletingUser ? 1 : selectedIds.length

  if (isLoading) return <div className={styles.pageLoader}>
      <Spinner />
    </div>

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
      <DataGrid
        rowData={users}
        columnDefs={colDefs}
        selectable
        pagination
        onRowSelected={(rows) => setSelectedIds(rows.map((r) => r.user_id))}
      />

      {/* 모바일: 카드 */}
      <div className={styles.cardList}>
        {users.map((user) => (
          <div key={user.user_id} className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.cardLeft}>
                <span className={styles.cardName}>{user.name}</span>
                <StatusBadge
                  label={user.is_active ? '활성' : '비활성'}
                  variant={user.is_active ? 'success' : 'neutral'}
                />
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
                <span className={styles.cardLabel}>매장</span>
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
