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
  useChangelog,
  useCreateChangelogEntry,
  useDeleteChangelogEntry,
  useUpdateChangelogEntry,
} from '../../../features/changelog/api/useChangelog.ts'
import { changelogTypeLabel, changelogTypeOrder } from '../../../features/changelog/constants.ts'
import type { ChangelogEntry, ChangelogEntryInput, ChangelogType } from '../../../features/changelog/types.ts'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import { toast } from '../../../store/toastStore.ts'
import { useUIStore } from '../../../store/uiStore.ts'
import { getDefaultDateRange } from '../../../utils/dateRange.ts'
import { formatDateLong } from '../../../utils/format.ts'
import { stripHtml } from '../../../utils/stripHtml.ts'
import pageStyles from '../../../styles/adminPage.module.css'
import ChangelogDeleteModal from './ChangelogDeleteModal.tsx'
import ChangelogFormModal from './ChangelogFormModal.tsx'
import styles from './ChangelogPage.module.css'

const typeBadgeVariant: Record<ChangelogType, 'info' | 'success' | 'danger'> = {
  NOTICE: 'info',
  UPDATE: 'success',
  URGENT: 'danger',
}

const TYPE_OPTIONS: { label: string; value: ChangelogType | undefined }[] = [
  { label: '전체', value: undefined },
  ...changelogTypeOrder.map((t) => ({ label: changelogTypeLabel[t], value: t })),
]

// 서버 페이징/필터 API가 없는 작은 리스트(전체를 한 번에 받아옴)라, 다른 관리자 페이지와
// 같은 모양을 맞추기 위해 Pagination/FilterPanel을 클라이언트 쪽에서 직접 처리함
const PAGE_SIZE = 15

export default function ChangelogPage() {
  const isMobile = useIsMobile(1279)
  const isTrulyMobile = useIsMobile(767)
  const { sidebarOpen } = useUIStore()
  const mobileDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mobileFilterRef = useRef<HTMLDivElement>(null)
  const { data: entries = [], isLoading } = useChangelog()
  const createMut = useCreateChangelogEntry()
  const updateMut = useUpdateChangelogEntry()
  const deleteMut = useDeleteChangelogEntry()

  const [page, setPage] = useState(0)
  const [search, setSearch] = useState<string | undefined>()
  const [type, setType] = useState<ChangelogType | undefined>()
  const [version, setVersion] = useState<string | undefined>()
  const defaultDateRange = getDefaultDateRange()
  const [dateFrom, setDateFrom] = useState(defaultDateRange.from)
  const [dateTo, setDateTo] = useState(defaultDateRange.to)
  const [filterModalOpen, setFilterModalOpen] = useState(false)
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const [mobileSearchInput, setMobileSearchInput] = useState(search ?? '')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ChangelogEntry | null>(null)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deletingEntry, setDeletingEntry] = useState<ChangelogEntry | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])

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
    setType(undefined)
    setVersion(undefined)
    setDateFrom(defaultDateRange.from)
    setDateTo(defaultDateRange.to)
    setMobileSearchInput('')
    setPage(0)
  }

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement).isContentEditable
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        if (formOpen || deleteModalOpen) return
        e.preventDefault()
        if (!isMobile) setFilterModalOpen(true)
        return
      }
      if (e.key === 'Backspace' && !filterModalOpen && !formOpen && !deleteModalOpen && !isTyping) {
        resetFilter()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterModalOpen, formOpen, deleteModalOpen, isMobile])

  const hasFilter =
    search !== undefined ||
    type !== undefined ||
    version !== undefined ||
    dateFrom !== defaultDateRange.from ||
    dateTo !== defaultDateRange.to

  const filtered = useMemo(() => {
    let result = entries
    if (search) {
      const q = search.toLowerCase()
      result = result.filter(
        (e) => e.title.toLowerCase().includes(q) || stripHtml(e.description).toLowerCase().includes(q)
      )
    }
    if (type !== undefined) result = result.filter((e) => e.type === type)
    if (version) {
      const q = version.toLowerCase()
      result = result.filter((e) => (e.version ?? '').toLowerCase().includes(q))
    }
    if (dateFrom) result = result.filter((e) => e.released_at >= dateFrom)
    if (dateTo) result = result.filter((e) => e.released_at <= dateTo)
    return result
  }, [entries, search, type, version, dateFrom, dateTo])

  const handleAdd = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const handleSave = (input: ChangelogEntryInput) => {
    const callbacks = {
      onSuccess: () => toast.success('저장됐어요'),
      onError: () => toast.error('저장에 실패했어요'),
    }
    if (editing) {
      updateMut.mutate({ id: editing.id, patch: input }, callbacks)
    } else {
      createMut.mutate(input, callbacks)
    }
    setFormOpen(false)
  }

  const handleBatchDelete = () => {
    setDeletingEntry(null)
    setDeleteModalOpen(true)
  }

  const handleSingleDelete = (entry: ChangelogEntry) => {
    setDeletingEntry(entry)
    setDeleteModalOpen(true)
  }

  const handleDeleteConfirm = () => {
    if (deletingEntry) {
      deleteMut.mutate(deletingEntry.id, {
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

  const deleteCount = deletingEntry ? 1 : selectedIds.length
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  // 필터/삭제 등으로 전체 개수가 줄어들어 현재 page가 범위를 벗어날 수 있어 매 렌더링마다 clamp함
  const safePage = Math.min(page, totalPages - 1)
  const pagedEntries = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE)

  const openEdit = (entry: ChangelogEntry) => {
    setEditing(entry)
    setFormOpen(true)
  }

  const colDefs: ColDef<ChangelogEntry>[] = [
    {
      headerName: '#',
      width: 56,
      pinned: 'left',
      resizable: false,
      sortable: false,
      valueGetter: (p) => (p.node?.rowIndex ?? 0) + 1 + safePage * PAGE_SIZE,
    },
    {
      field: 'type',
      headerName: '유형',
      width: 110,
      cellRenderer: (p: { value: ChangelogType }) => (
        <StatusBadge label={changelogTypeLabel[p.value]} variant={typeBadgeVariant[p.value]} />
      ),
    },
    { field: 'version', headerName: '버전', width: 100, valueFormatter: (p) => (p.value ? `v${p.value}` : '-') },
    { field: 'title', headerName: '제목', flex: 1 },
    { field: 'description', headerName: '설명', flex: 2, valueFormatter: (p) => stripHtml(p.value) },
    { field: 'released_at', headerName: '게시일', width: 130 },
    {
      field: 'is_active',
      headerName: '상태',
      width: 100,
      cellRenderer: (p: { value: boolean }) => (
        <StatusBadge label={p.value ? '활성' : '비활성'} variant={p.value ? 'success' : 'neutral'} />
      ),
    },
    {
      headerName: '',
      width: 80,
      resizable: false,
      cellRenderer: (p: { data: ChangelogEntry }) => (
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
      <AdminPageHeader
        title="공지사항"
        subtitle={
          dateFrom && dateTo
            ? `${formatDateLong(dateFrom)} ~ ${formatDateLong(dateTo)}에 총 ${filtered.length}개의 공지가 있습니다`
            : `총 ${filtered.length}개의 공지가 등록되어 있습니다`
        }
        hasFilter={hasFilter}
        onFilterOpen={() => setFilterModalOpen(true)}
        onFilterReset={resetFilter}
      >
        {selectedIds.length > 0 && (
          <button className={pageStyles.deleteBtn} onClick={handleBatchDelete}>
            <MdDelete size={16} />
            {selectedIds.length}개 삭제
          </button>
        )}
        <button className={styles.addBtn} onClick={handleAdd}>
          <MdAdd size={18} />
          공지 추가
        </button>
      </AdminPageHeader>

      {/* 모바일: 인라인 필터 */}
      {isMobile && (
        <div ref={mobileFilterRef} className={pageStyles.mobileFilter}>
          <div
            className={`${pageStyles.mobileFilterPanel} ${mobileExpanded ? pageStyles.mobileFilterPanelOpen : ''} ${hasFilter ? pageStyles.mobileFilterPanelActive : ''}`}
          >
            <MdSearch size={18} className={pageStyles.mobileFilterIcon} />
            <input
              className={pageStyles.mobileFilterInput}
              placeholder="제목 또는 설명으로 검색..."
              value={mobileSearchInput}
              onChange={(e) => handleMobileSearchChange(e.target.value)}
            />
            {hasFilter && (
              <button className={pageStyles.mobileResetBtn} onClick={resetFilter}>
                <MdClose size={14} />
              </button>
            )}
            <span className={pageStyles.mobileFilterDivider} />
            <button
              className={`${pageStyles.mobileExpandToggle} ${
                type !== undefined || version !== undefined ||
                dateFrom !== defaultDateRange.from || dateTo !== defaultDateRange.to
                  ? pageStyles.mobileExpandToggleActive
                  : ''
              }`}
              onClick={() => setMobileExpanded((v) => !v)}
            >
              <MdKeyboardArrowDown
                size={20}
                className={`${pageStyles.mobileExpandIcon} ${mobileExpanded ? pageStyles.mobileExpandIconOpen : ''}`}
              />
            </button>
          </div>

          <div className={`${pageStyles.mobileExpandSection} ${mobileExpanded ? pageStyles.mobileExpandSectionOpen : ''}`}>
            <div className={pageStyles.mobileExpandInner}>
              <div className={pageStyles.mobileExpandRow}>
                <span className={pageStyles.mobileExpandLabel}>유형</span>
                <div className={pageStyles.mobileStatusChips}>
                  {TYPE_OPTIONS.map((opt) => (
                    <button
                      key={String(opt.value)}
                      className={`${pageStyles.mobileStatusChip} ${type === opt.value ? pageStyles.mobileStatusChipActive : ''}`}
                      onClick={() => { setType(opt.value); setPage(0) }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className={pageStyles.mobileExpandRow}>
                <span className={pageStyles.mobileExpandLabel}>버전</span>
                <input
                  className={styles.mobileNameInput}
                  placeholder="버전으로 검색..."
                  value={version ?? ''}
                  onChange={(e) => { setVersion(e.target.value.trim() || undefined); setPage(0) }}
                />
              </div>
              <div className={pageStyles.mobileExpandRow}>
                <span className={pageStyles.mobileExpandLabel}>게시일</span>
                <div className={styles.mobileDateRangeInputs}>
                  <input
                    type="date"
                    className={styles.mobileDateInput}
                    value={dateFrom}
                    max={dateTo || undefined}
                    onChange={(e) => { setDateFrom(e.target.value); setPage(0) }}
                  />
                  <input
                    type="date"
                    className={styles.mobileDateInput}
                    value={dateTo}
                    min={dateFrom || undefined}
                    onChange={(e) => { setDateTo(e.target.value); setPage(0) }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PC: AG Grid */}
      <DataGrid
        rowData={pagedEntries}
        columnDefs={colDefs}
        selectable
        fixedRows={PAGE_SIZE}
        getRowId={(r) => r.id}
        onRowSelected={(rows) => setSelectedIds(rows.map((r) => r.id))}
      />

      {/* 데스크탑: 인라인 페이지네이션 */}
      <div className={pageStyles.desktopPagination}>
        <Pagination page={safePage} totalPages={totalPages} total={filtered.length} onChange={setPage} />
      </div>

      {/* 모바일: 하단 고정 페이지네이션 바 */}
      {isMobile && (
        <div
          className={pageStyles.mobilePaginationBar}
          style={isTrulyMobile ? {} : { left: sidebarOpen ? '270px' : '64px' }}
        >
          <Pagination page={safePage} totalPages={totalPages} total={filtered.length} onChange={setPage} />
        </div>
      )}

      {/* 모바일: 카드 */}
      <div className={pageStyles.cardList}>
        {pagedEntries.map((entry) => (
          <div key={entry.id} className={pageStyles.card}>
            <div className={pageStyles.cardHeader}>
              <div className={pageStyles.cardLeft}>
                <StatusBadge label={changelogTypeLabel[entry.type]} variant={typeBadgeVariant[entry.type]} />
                <span className={pageStyles.cardName}>{entry.version ? `v${entry.version} ` : ''}{entry.title}</span>
              </div>
              <div className={pageStyles.cardBtns}>
                <button className={pageStyles.editBtn} onClick={() => openEdit(entry)}>
                  <MdSearch size={16} />
                </button>
                <button className={pageStyles.deleteBtnSm} onClick={() => handleSingleDelete(entry)}>
                  <MdDelete size={16} />
                </button>
              </div>
            </div>
            <div className={pageStyles.cardBody}>
              <div className={pageStyles.cardRow}>
                <span className={pageStyles.cardLabel}>설명</span>
                <span className={pageStyles.cardValue}>{stripHtml(entry.description)}</span>
              </div>
              <div className={pageStyles.cardRow}>
                <span className={pageStyles.cardLabel}>게시일</span>
                <span className={pageStyles.cardValue}>{entry.released_at}</span>
              </div>
              <div className={pageStyles.cardRow}>
                <span className={pageStyles.cardLabel}>상태</span>
                <StatusBadge label={entry.is_active ? '활성' : '비활성'} variant={entry.is_active ? 'success' : 'neutral'} />
              </div>
            </div>
          </div>
        ))}

        <button className={pageStyles.fab} onClick={handleAdd}>
          <MdAdd size={24} />
        </button>
      </div>

      {!isMobile && (
        <FilterPanel
          isOpen={filterModalOpen}
          onClose={() => setFilterModalOpen(false)}
          searchPlaceholder="제목 또는 설명으로 검색..."
          searchValue={search}
          onSearchChange={(v) => { setSearch(v); setPage(0) }}
          bubbles={[
            {
              label: '유형',
              value: type,
              options: TYPE_OPTIONS,
              onChange: (v) => { setType(v as ChangelogType | undefined); setPage(0) },
            },
            {
              label: '버전',
              value: version,
              type: 'text',
              textPlaceholder: '버전으로 검색...',
              onChange: (v) => { setVersion(v as string | undefined); setPage(0) },
            },
            {
              label: '게시일',
              value: dateFrom || dateTo ? 'x' : undefined,
              type: 'date-range',
              dateFrom,
              dateTo,
              onChange: () => {},
              onDateRangeChange: (from, to) => { setDateFrom(from); setDateTo(to); setPage(0) },
            },
          ]}
        />
      )}

      <ChangelogFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        entry={editing}
        onSave={handleSave}
      />

      <ChangelogDeleteModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
        count={deleteCount}
        entryTitle={deletingEntry?.title}
      />
    </div>
  )
}
