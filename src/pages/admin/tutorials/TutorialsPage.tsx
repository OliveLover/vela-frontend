import type { ColDef } from 'ag-grid-community'
import { useState } from 'react'
import { MdAdd, MdDelete, MdSearch } from 'react-icons/md'
import AdminPageHeader from '../../../components/admin/AdminPageHeader.tsx'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import Pagination from '../../../components/ui/pagination/Pagination.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import { useDeleteTutorial, useTutorials, useUpsertTutorial } from '../../../features/tutorials/api/useTutorials.ts'
import type { Tutorial, TutorialInput } from '../../../features/tutorials/types.ts'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import { toast } from '../../../store/toastStore.ts'
import { useUIStore } from '../../../store/uiStore.ts'
import pageStyles from '../../../styles/adminPage.module.css'
import styles from './TutorialsPage.module.css'
import TutorialDeleteModal from './TutorialDeleteModal.tsx'
import TutorialFormModal from './TutorialFormModal.tsx'

// 서버 페이징이 없는 작은 리스트(전체를 한 번에 받아옴)라, 다른 관리자 페이지와 같은
// 모양을 맞추기 위해 Pagination 컴포넌트를 클라이언트 쪽에서 직접 슬라이싱해 사용함
const PAGE_SIZE = 15

export default function TutorialsPage() {
  const isMobile = useIsMobile(1279)
  const isTrulyMobile = useIsMobile(767)
  const { sidebarOpen } = useUIStore()
  const { data: tutorials = [], isLoading } = useTutorials()
  const [page, setPage] = useState(0)
  const upsertMut = useUpsertTutorial()
  const deleteMut = useDeleteTutorial()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Tutorial | null>(null)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deletingTutorial, setDeletingTutorial] = useState<Tutorial | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  const handleAdd = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (tutorial: Tutorial) => {
    setEditing(tutorial)
    setFormOpen(true)
  }

  const handleSave = (input: TutorialInput) => {
    upsertMut.mutate(input, {
      onSuccess: () => toast.success('저장됐어요'),
      onError: () => toast.error('저장에 실패했어요'),
    })
    setFormOpen(false)
  }

  const handleBatchDelete = () => {
    setDeletingTutorial(null)
    setDeleteModalOpen(true)
  }

  const handleSingleDelete = (tutorial: Tutorial) => {
    setDeletingTutorial(tutorial)
    setDeleteModalOpen(true)
  }

  const handleDeleteConfirm = () => {
    if (deletingTutorial) {
      deleteMut.mutate(deletingTutorial.id, {
        onSuccess: () => toast.success('삭제됐어요'),
        onError: () => toast.error('삭제에 실패했어요'),
      })
    } else {
      const ids = selectedIds
      setSelectedIds([])
      Promise.allSettled(ids.map((id) => deleteMut.mutateAsync(id))).then((results) => {
        const failed = results.filter((r) => r.status === 'rejected').length
        if (failed === 0) {
          toast.success(`${ids.length}개 삭제됐어요`)
        } else {
          toast.error(`${ids.length - failed}개 삭제됐고, ${failed}개는 실패했어요`)
        }
      })
    }
    setDeleteModalOpen(false)
  }

  const deleteCount = deletingTutorial ? 1 : selectedIds.length
  const totalPages = Math.max(1, Math.ceil(tutorials.length / PAGE_SIZE))
  // 삭제 등으로 전체 개수가 줄어들어 현재 page가 범위를 벗어날 수 있어 매 렌더링마다 clamp함
  const safePage = Math.min(page, totalPages - 1)
  const pagedTutorials = tutorials.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE)

  const colDefs: ColDef<Tutorial>[] = [
    {
      headerName: '#',
      width: 56,
      pinned: 'left',
      resizable: false,
      sortable: false,
      valueGetter: (p) => (p.node?.rowIndex ?? 0) + 1 + safePage * PAGE_SIZE,
    },
    { field: 'route_path', headerName: '경로', width: 220 },
    { field: 'title', headerName: '투어 이름', flex: 1 },
    { headerName: '스텝 수', width: 100, valueGetter: (p) => `${p.data?.steps.length ?? 0}개` },
    {
      headerName: '',
      width: 80,
      resizable: false,
      cellRenderer: (p: { data: Tutorial }) => (
        <button className={pageStyles.editBtn} onClick={() => openEdit(p.data)}>
          <MdSearch size={16} />
        </button>
      ),
    },
  ]

  if (isLoading) return (
    <div className={pageStyles.pageLoader}>
      <Spinner />
    </div>
  )

  return (
    <div className={pageStyles.page}>
      <AdminPageHeader title="가이드 투어 설정" subtitle={`총 ${tutorials.length}개 경로에 가이드 투어가 등록되어 있습니다`}>
        {selectedIds.length > 0 && (
          <button className={pageStyles.deleteBtn} onClick={handleBatchDelete}>
            <MdDelete size={16} />
            {selectedIds.length}개 삭제
          </button>
        )}
        <button className={styles.addBtn} onClick={handleAdd}>
          <MdAdd size={18} />
          가이드 투어 추가
        </button>
      </AdminPageHeader>

      {/* PC: AG Grid */}
      <DataGrid
        rowData={pagedTutorials}
        columnDefs={colDefs}
        selectable
        fixedRows={PAGE_SIZE}
        getRowId={(r) => r.id}
        onRowSelected={(rows) => setSelectedIds(rows.map((r) => r.id))}
      />

      {/* 데스크탑: 인라인 페이지네이션 */}
      <div className={pageStyles.desktopPagination}>
        <Pagination page={safePage} totalPages={totalPages} total={tutorials.length} onChange={setPage} />
      </div>

      {/* 모바일: 하단 고정 페이지네이션 바 */}
      {isMobile && (
        <div
          className={pageStyles.mobilePaginationBar}
          style={isTrulyMobile ? {} : { left: sidebarOpen ? '270px' : '64px' }}
        >
          <Pagination page={safePage} totalPages={totalPages} total={tutorials.length} onChange={setPage} />
        </div>
      )}

      {/* 모바일: 카드 */}
      <div className={pageStyles.cardList}>
        {pagedTutorials.map((tutorial) => (
          <div key={tutorial.id} className={pageStyles.card}>
            <div className={pageStyles.cardHeader}>
              <div className={pageStyles.cardLeft}>
                <span className={pageStyles.cardName}>{tutorial.route_path}</span>
              </div>
              <div className={pageStyles.cardBtns}>
                <button className={pageStyles.editBtn} onClick={() => openEdit(tutorial)}>
                  <MdSearch size={16} />
                </button>
                <button className={pageStyles.deleteBtnSm} onClick={() => handleSingleDelete(tutorial)}>
                  <MdDelete size={16} />
                </button>
              </div>
            </div>
            <div className={pageStyles.cardBody}>
              <div className={pageStyles.cardRow}>
                <span className={pageStyles.cardLabel}>제목</span>
                <span className={pageStyles.cardValue}>{tutorial.title}</span>
              </div>
              <div className={pageStyles.cardRow}>
                <span className={pageStyles.cardLabel}>스텝 수</span>
                <span className={pageStyles.cardValue}>{tutorial.steps.length}개</span>
              </div>
            </div>
          </div>
        ))}

        <button className={pageStyles.fab} onClick={handleAdd}>
          <MdAdd size={24} />
        </button>
      </div>

      <TutorialFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        tutorial={editing}
        onSave={handleSave}
      />

      <TutorialDeleteModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
        count={deleteCount}
        routePath={deletingTutorial?.route_path}
      />
    </div>
  )
}
