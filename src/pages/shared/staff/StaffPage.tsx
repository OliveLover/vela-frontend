import type { ColDef } from 'ag-grid-community'
import { useState } from 'react'
import { MdAdd, MdCheck, MdClose, MdSearch } from 'react-icons/md'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import {
  useApproveStaff,
  useRejectStaff,
  useRemoveStaff,
  useStaff,
  useUpdateStaffRole,
} from '../../../features/staff/api/useStaff.ts'
import type { StaffMember } from '../../../features/staff/types.ts'
import { useAuthStore } from '../../../store/authStore.ts'
import { formatDate } from '../../../utils/format.ts'
import StaffDetailModal from './StaffDetailModal.tsx'
import StaffInviteModal from './StaffInviteModal.tsx'
import styles from './StaffPage.module.css'

const roleLabel: Record<string, string> = {
  OWNER: '오너',
  MANAGER: '매니저',
  STAFF: '스태프',
}

type Tab = 'active' | 'pending' | 'left'

export default function StaffPage() {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const { data: allStaff = [], isLoading } = useStaff(userId)

  const approveMut = useApproveStaff(userId)
  const rejectMut = useRejectStaff(userId)
  const updateRoleMut = useUpdateStaffRole(userId)
  const removeMut = useRemoveStaff(userId)

  const [activeTab, setActiveTab] = useState<Tab>('active')
  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [inviteModalOpen, setInviteModalOpen] = useState(false)
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null)

  const activeList = allStaff.filter((s) => s.status === 'active')
  const pendingList = allStaff.filter((s) => s.status === 'pending')
  const leftList = allStaff.filter((s) => s.status === 'left' || s.status === 'rejected')

  const openDetail = (staff: StaffMember) => {
    setSelectedStaff(staff)
    setDetailModalOpen(true)
  }

  const staffColDefs: ColDef<StaffMember>[] = [
    { field: 'user_name', headerName: '이름', flex: 1 },
    { field: 'user_email', headerName: '이메일', flex: 2 },
    {
      field: 'role',
      headerName: '역할',
      flex: 1,
      valueFormatter: (p) => roleLabel[p.value] ?? p.value,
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
      valueFormatter: (p) => roleLabel[p.value] ?? p.value,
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

  const leftColDefs: ColDef<StaffMember>[] = [
    { field: 'user_name', headerName: '이름', flex: 1 },
    { field: 'user_email', headerName: '이메일', flex: 2 },
    {
      field: 'role',
      headerName: '역할',
      flex: 1,
      valueFormatter: (p) => roleLabel[p.value] ?? p.value,
    },
    {
      field: 'status',
      headerName: '상태',
      width: 100,
      cellRenderer: (p: { value: string }) => (
        <StatusBadge
          label={p.value === 'rejected' ? '거절' : '퇴사'}
          variant="neutral"
        />
      ),
    },
    {
      field: 'joined_at',
      headerName: '입사일',
      flex: 1,
      valueFormatter: (p) => formatDate(p.value),
    },
    {
      field: 'left_at',
      headerName: '퇴사일',
      flex: 1,
      valueFormatter: (p) => formatDate(p.value),
    },
  ]

  const renderActiveCards = () =>
    activeList.map((s) => (
      <div key={s.id} className={styles.card}>
        <div className={styles.cardHeader}>
          <div className={styles.cardLeft}>
            <span className={styles.cardName}>{s.user_name}</span>
            <span className={styles.roleBadge}>{roleLabel[s.role] ?? s.role}</span>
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
    pendingList.length === 0 ? (
      <p className={styles.empty}>승인 대기 중인 스태프가 없습니다</p>
    ) : (
      pendingList.map((s) => (
        <div key={s.id} className={styles.card}>
          <div className={styles.cardHeader}>
            <div className={styles.cardLeft}>
              <span className={styles.cardName}>{s.user_name}</span>
              <span className={styles.roleBadge}>{roleLabel[s.role] ?? s.role}</span>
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

  const renderLeftCards = () =>
    leftList.length === 0 ? (
      <p className={styles.empty}>퇴사자가 없습니다</p>
    ) : (
      leftList.map((s) => (
        <div key={s.id} className={styles.card}>
          <div className={styles.cardHeader}>
            <div className={styles.cardLeft}>
              <span className={styles.cardName}>{s.user_name}</span>
              <span className={styles.roleBadge}>{roleLabel[s.role] ?? s.role}</span>
              <StatusBadge
                label={s.status === 'rejected' ? '거절' : '퇴사'}
                variant="neutral"
              />
            </div>
          </div>
          <div className={styles.cardBody}>
            <div className={styles.cardRow}>
              <span className={styles.cardLabel}>이메일</span>
              <span className={styles.cardValue}>{s.user_email}</span>
            </div>
            {s.left_at && (
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>퇴사일</span>
                <span className={`${styles.cardValue} ${styles.resignedDate}`}>
                  {formatDate(s.left_at)}
                </span>
              </div>
            )}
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

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>스태프 관리</h1>
          <p className={styles.subtitle}>매장 스태프를 관리합니다</p>
        </div>
        <button className={styles.addBtn} onClick={() => setInviteModalOpen(true)}>
          <MdAdd size={18} />
          초대 링크 생성
        </button>
      </div>

      <div className={styles.tabs}>
        <button
          className={`${styles.tab} ${activeTab === 'active' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('active')}
        >
          스태프 목록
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
          className={`${styles.tab} ${activeTab === 'left' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('left')}
        >
          퇴사자
          {leftList.length > 0 && (
            <span className={styles.tabCount}>{leftList.length}</span>
          )}
        </button>
      </div>

      {activeTab === 'active' && (
        <>
          <DataGrid rowData={activeList} columnDefs={staffColDefs} pagination />
          <div className={styles.cardList}>{renderActiveCards()}</div>
        </>
      )}

      {activeTab === 'pending' && (
        <>
          <DataGrid rowData={pendingList} columnDefs={pendingColDefs} pagination />
          <div className={styles.cardList}>{renderPendingCards()}</div>
        </>
      )}

      {activeTab === 'left' && (
        <>
          <DataGrid rowData={leftList} columnDefs={leftColDefs} pagination />
          <div className={styles.cardList}>{renderLeftCards()}</div>
        </>
      )}

      <StaffDetailModal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        staff={selectedStaff}
        onSaveRole={(id, role) => {
          updateRoleMut.mutate({ id, role })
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
    </div>
  )
}
