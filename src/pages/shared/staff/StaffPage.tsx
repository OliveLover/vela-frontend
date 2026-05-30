import type { ColDef, GridReadyEvent } from 'ag-grid-community'
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import { useRef, useState } from 'react'
import { MdAdd, MdCheck, MdClose, MdSearch } from 'react-icons/md'
import {
  useApproveInvite,
  usePendingInvites,
  useRejectInvite,
  useResignStaff,
  useStaff,
  useUpdateStaff,
} from '../../../features/staff/api/useStaff.ts'
import type {
  StaffHistory,
  StaffMember,
} from '../../../features/staff/types.ts'
import { useAuthStore } from '../../../store/authStore.ts'
import { useAgTheme } from '../../../utils/agTheme.ts'
import { formatDate } from '../../../utils/format.ts'
import StaffDetailModal from './StaffDetailModal.tsx'
import StaffInviteModal from './StaffInviteModal.tsx'
import styles from './StaffPage.module.css'

ModuleRegistry.registerModules([AllCommunityModule])

export interface PendingInvite {
  invite_id: string
  name: string
  email: string
  requested_at: string
}

const roleLabel: Record<StaffMember['role'], string> = {
  MANAGER: '매니저',
  STAFF: '스태프',
}

type Tab = 'staff' | 'pending' | 'resigned'

export default function StaffPage() {
  const gridRef = useRef<AgGridReact>(null)
  const { user } = useAuthStore()
  const shopId = user?.shopId ?? 'shop-1'
  const { data: staffList = [], isLoading } = useStaff(shopId)
  const { data: pendingList = [] } = usePendingInvites(shopId)
  const updateMut = useUpdateStaff(shopId)
  const resignMut = useResignStaff(shopId)
  const approveMut = useApproveInvite(shopId)
  const rejectMut = useRejectInvite(shopId)
  const [activeTab, setActiveTab] = useState<Tab>('staff')

  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [inviteModalOpen, setInviteModalOpen] = useState(false)
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null)
  const agTheme = useAgTheme()

  const activeStaff = staffList.filter((s) => !s.left_at)
  const resignedStaff = staffList.filter((s) => !!s.left_at)

  const dummyStaffHistories: Record<string, StaffHistory[]> = {
    '1': [
      {
        history_id: 'h1',
        date: '2026-05-10',
        customer_name: '김민지',
        service_name: '커트',
        duration_minutes: 60,
        price: 30000,
      },
      {
        history_id: 'h2',
        date: '2026-05-10',
        customer_name: '이수진',
        service_name: '염색',
        duration_minutes: 120,
        price: 80000,
      },
    ],
    '2': [
      {
        history_id: 'h4',
        date: '2026-05-10',
        customer_name: '홍길동',
        service_name: '커트',
        duration_minutes: 60,
        price: 30000,
      },
    ],
  }

  const staffColDefs: ColDef<StaffMember>[] = [
    { field: 'name', headerName: '이름', flex: 1 },
    { field: 'email', headerName: '이메일', flex: 2 },
    {
      field: 'role',
      headerName: '역할',
      flex: 1,
      valueFormatter: (p) => roleLabel[p.value as StaffMember['role']],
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
        <button
          className={styles.detailBtn}
          onClick={() => {
            setSelectedStaff(p.data)
            setDetailModalOpen(true)
          }}
        >
          <MdSearch size={16} />
        </button>
      ),
    },
  ]

  const resignedColDefs: ColDef<StaffMember>[] = [
    { field: 'name', headerName: '이름', flex: 1 },
    { field: 'email', headerName: '이메일', flex: 2 },
    {
      field: 'role',
      headerName: '역할',
      flex: 1,
      valueFormatter: (p) => roleLabel[p.value as StaffMember['role']],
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

  const pendingColDefs: ColDef<PendingInvite>[] = [
    { field: 'name', headerName: '이름', flex: 1 },
    { field: 'email', headerName: '이메일', flex: 2 },
    {
      field: 'requested_at',
      headerName: '신청일',
      flex: 1,
      valueFormatter: (p) => formatDate(p.value),
    },
    {
      headerName: '처리',
      width: 120,
      resizable: false,
      cellRenderer: (p: { data: PendingInvite }) => (
        <div className={styles.pendingBtns}>
          <button
            className={styles.approveBtn}
            onClick={() => handleApprove(p.data.invite_id)}
          >
            <MdCheck size={16} />
          </button>
          <button
            className={styles.rejectBtn}
            onClick={() => handleReject(p.data.invite_id)}
          >
            <MdClose size={16} />
          </button>
        </div>
      ),
    },
  ]

  const onGridReady = (e: GridReadyEvent) => e.api.sizeColumnsToFit()

  const handleApprove = (invite_id: string) => approveMut.mutate(invite_id)
  const handleReject = (invite_id: string) => rejectMut.mutate(invite_id)
  const handleResign = (user_id: string) => {
    resignMut.mutate(user_id)
    setDetailModalOpen(false)
  }

  const renderStaffCards = (list: StaffMember[], showResignedInfo = false) =>
    list.map((staff) => (
      <div key={staff.user_id} className={styles.card}>
        <div className={styles.cardHeader}>
          <div className={styles.cardLeft}>
            <span className={styles.cardName}>{staff.name}</span>
            <span className={styles.roleBadge}>{roleLabel[staff.role]}</span>
            {!showResignedInfo && (
              <span
                className={
                  staff.is_active ? styles.badgeActive : styles.badgeInactive
                }
              >
                {staff.is_active ? '활성' : '비활성'}
              </span>
            )}
          </div>
          {!showResignedInfo && (
            <button
              className={styles.detailBtn}
              onClick={() => {
                setSelectedStaff(staff)
                setDetailModalOpen(true)
              }}
            >
              <MdSearch size={16} />
            </button>
          )}
        </div>
        <div className={styles.cardBody}>
          <div className={styles.cardRow}>
            <span className={styles.cardLabel}>이메일</span>
            <span className={styles.cardValue}>{staff.email}</span>
          </div>
          <div className={styles.cardRow}>
            <span className={styles.cardLabel}>입사일</span>
            <span className={styles.cardValue}>
              {formatDate(staff.joined_at)}
            </span>
          </div>
          {showResignedInfo && staff.left_at && (
            <div className={styles.cardRow}>
              <span className={styles.cardLabel}>퇴사일</span>
              <span className={`${styles.cardValue} ${styles.resignedDate}`}>
                {formatDate(staff.left_at)}
              </span>
            </div>
          )}
        </div>
      </div>
    ))

  if (isLoading) {
    return <div className={styles.page}>불러오는 중...</div>
  }

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>스태프 관리</h1>
          <p className={styles.subtitle}>매장 스태프를 관리합니다</p>
        </div>
        <button
          className={styles.addBtn}
          onClick={() => setInviteModalOpen(true)}
        >
          <MdAdd size={18} />
          초대 링크 생성
        </button>
      </div>

      {/* 탭 */}
      <div className={styles.tabs}>
        <button
          className={`${styles.tab} ${activeTab === 'staff' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('staff')}
        >
          스태프 목록
          <span className={styles.tabCount}>{activeStaff.length}</span>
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
          className={`${styles.tab} ${activeTab === 'resigned' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('resigned')}
        >
          퇴사자
          {resignedStaff.length > 0 && (
            <span className={styles.tabCount}>{resignedStaff.length}</span>
          )}
        </button>
      </div>

      {/* 스태프 목록 */}
      {activeTab === 'staff' && (
        <>
          <div className={`${styles.gridWrap}`}>
            <AgGridReact
              ref={gridRef}
              rowData={activeStaff}
              columnDefs={staffColDefs}
              onGridReady={onGridReady}
              domLayout="autoHeight"
              theme={agTheme}
              suppressRowClickSelection
            />
          </div>
          <div className={styles.cardList}>{renderStaffCards(activeStaff)}</div>
        </>
      )}

      {/* 승인 대기 */}
      {activeTab === 'pending' && (
        <>
          <div className={`${styles.gridWrap}`}>
            <AgGridReact
              rowData={pendingList}
              columnDefs={pendingColDefs}
              onGridReady={onGridReady}
              domLayout="autoHeight"
              theme={agTheme}
              suppressRowClickSelection
            />
          </div>
          <div className={styles.cardList}>
            {pendingList.length === 0 ? (
              <p className={styles.empty}>승인 대기 중인 스태프가 없습니다</p>
            ) : (
              pendingList.map((invite) => (
                <div key={invite.invite_id} className={styles.card}>
                  <div className={styles.cardHeader}>
                    <div className={styles.cardLeft}>
                      <span className={styles.cardName}>{invite.name}</span>
                    </div>
                    <div className={styles.pendingBtns}>
                      <button
                        className={styles.approveBtn}
                        onClick={() => handleApprove(invite.invite_id)}
                      >
                        <MdCheck size={16} />
                      </button>
                      <button
                        className={styles.rejectBtn}
                        onClick={() => handleReject(invite.invite_id)}
                      >
                        <MdClose size={16} />
                      </button>
                    </div>
                  </div>
                  <div className={styles.cardBody}>
                    <div className={styles.cardRow}>
                      <span className={styles.cardLabel}>이메일</span>
                      <span className={styles.cardValue}>{invite.email}</span>
                    </div>
                    <div className={styles.cardRow}>
                      <span className={styles.cardLabel}>신청일</span>
                      <span className={styles.cardValue}>
                        {formatDate(invite.requested_at)}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* 퇴사자 */}
      {activeTab === 'resigned' && (
        <>
          <div className={`${styles.gridWrap}`}>
            <AgGridReact
              rowData={resignedStaff}
              columnDefs={resignedColDefs}
              onGridReady={onGridReady}
              domLayout="autoHeight"
              theme={agTheme}
              suppressRowClickSelection
            />
          </div>
          <div className={styles.cardList}>
            {resignedStaff.length === 0 ? (
              <p className={styles.empty}>퇴사자가 없습니다</p>
            ) : (
              renderStaffCards(resignedStaff, true)
            )}
          </div>
        </>
      )}

      <StaffDetailModal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        staff={selectedStaff}
        histories={
          selectedStaff
            ? (dummyStaffHistories[selectedStaff.user_id] ?? [])
            : []
        }
        onSave={(data) => {
          if (selectedStaff) {
            updateMut.mutate({ id: selectedStaff.user_id, patch: data })
          }
          setDetailModalOpen(false)
        }}
        onResign={handleResign}
      />

      <StaffInviteModal
        isOpen={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
      />
    </div>
  )
}
