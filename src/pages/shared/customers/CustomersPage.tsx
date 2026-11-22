import type { ColDef } from 'ag-grid-community'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MdAdd, MdBlock, MdClose, MdDelete, MdKeyboardArrowDown, MdSearch } from 'react-icons/md'
import AdminPageHeader from '../../../components/admin/AdminPageHeader.tsx'
import FilterPanel from '../../../components/admin/FilterPanel.tsx'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import Pagination from '../../../components/ui/pagination/Pagination.tsx'
import {
  useBlacklistCustomer,
  useCreateCustomer,
  useCustomers,
  useDeleteCustomer,
  useUpdateCustomer,
} from '../../../features/customers/api/useCustomers.ts'
import type {
  Customer,
  CustomerInput,
} from '../../../features/customers/types.ts'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import { useFocusTarget } from '../../../hooks/useFocusTarget.ts'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import { toast } from '../../../store/toastStore.ts'
import { useUIStore } from '../../../store/uiStore.ts'
import { formatPhoneNumber } from '../../../utils/format.ts'
import CustomerDeleteModal from './CustomerDeleteModal.tsx'
import CustomerFormModal from './CustomerFormModal.tsx'
import styles from './CustomersPage.module.css'

const PAGE_SIZE = 15

function formatDate(date?: string) {
  if (!date) return '-'
  return new Date(date).toLocaleDateString('ko-KR')
}

// 미수금과 선결제 잔액을 따로 보여주면 "합치면 상쇄되는 거 아니야?"라는 혼란을 주므로, 순액
// 하나로 보여주고 부호로만 구분함(실제 상계는 결제 모달에서 직원이 명시적으로 해야 일어남 —
// 이건 표시만 합친 것). 양수=선결제 잔액, 음수=미수금
function formatNetBalance(net: number) {
  if (net === 0) return '0원'
  return `${net > 0 ? '+' : '-'}${Math.abs(net).toLocaleString()}원`
}

const genderLabel: Record<string, string> = {
  MALE: '남성',
  FEMALE: '여성',
}

const BLACKLIST_OPTIONS = [
  { label: '전체', value: undefined },
  { label: '정상', value: false },
  { label: '블랙리스트', value: true },
] as const

export default function CustomersPage() {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const canManage = user ? getActiveShop(user)?.role !== 'STAFF' : false
  const isMobile = useIsMobile(1279)
  const isTrulyMobile = useIsMobile(767)
  const { sidebarOpen } = useUIStore()

  const [page, setPage] = useState(0)
  const [search, setSearch] = useState<string | undefined>()
  const [isBlacklisted, setIsBlacklisted] = useState<boolean | undefined>()
  const [filterModalOpen, setFilterModalOpen] = useState(false)
  const [mobileSearchInput, setMobileSearchInput] = useState(search ?? '')
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const mobileFilterRef = useRef<HTMLDivElement>(null)
  const mobileDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const { data: customers = [], isLoading, isFetching } = useCustomers(userId)
  const createMut = useCreateCustomer(userId)
  const updateMut = useUpdateCustomer(userId)
  const deleteMut = useDeleteCustomer(userId)
  const blacklistMut = useBlacklistCustomer(userId)

  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [formModalOpen, setFormModalOpen] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null)
  const [deletingCustomer, setDeletingCustomer] = useState<Customer | null>(null)

  // 알림(종모양)에서 "OO님에게 회원권을 판매했어요"처럼 고객 대상 알림 클릭해서 들어왔을 때
  // 바로 그 고객 상세 모달을 열어줌
  useFocusTarget(
    customers,
    (c) => c.customer_id,
    (c) => {
      setEditingCustomer(c)
      setFormModalOpen(true)
    }
  )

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

  const resetFilter = () => {
    setSearch(undefined)
    setIsBlacklisted(undefined)
    setMobileSearchInput('')
    setPage(0)
  }

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      const isTyping =
        tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement).isContentEditable
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        if (formModalOpen || deleteModalOpen) return
        e.preventDefault()
        if (!isMobile) setFilterModalOpen(true)
        return
      }
      if (e.key === 'Backspace' && !filterModalOpen && !formModalOpen && !deleteModalOpen && !isTyping) {
        resetFilter()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [filterModalOpen, formModalOpen, deleteModalOpen, isMobile])

  const hasFilter = search !== undefined || isBlacklisted !== undefined

  const filtered = useMemo(() => {
    let result = customers
    if (search) {
      const q = search.toLowerCase()
      result = result.filter(
        (c) => c.name.toLowerCase().includes(q) || c.phone.includes(q)
      )
    }
    if (isBlacklisted !== undefined) {
      result = result.filter((c) => c.is_blacklisted === isBlacklisted)
    }
    // 최근 방문일 내림차순 (방문 기록 없는 고객은 맨 아래), 같으면 이름순
    return [...result].sort((a, b) => {
      if (a.last_visited_at !== b.last_visited_at) {
        if (!a.last_visited_at) return 1
        if (!b.last_visited_at) return -1
        return b.last_visited_at.localeCompare(a.last_visited_at)
      }
      return a.name.localeCompare(b.name, 'ko')
    })
  }, [customers, search, isBlacklisted])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageCustomers = useMemo(
    () => filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [filtered, page]
  )

  const colDefs = useMemo<ColDef<Customer>[]>(() => [
    {
      headerName: '#',
      width: 56,
      pinned: 'left',
      resizable: false,
      sortable: false,
      valueGetter: (p) => (p.node?.rowIndex ?? 0) + 1 + page * PAGE_SIZE,
    },
    { field: 'name', headerName: '고객명', flex: 1 },
    {
      field: 'birth_date',
      headerName: '생년월일',
      width: 110,
      valueFormatter: (p) => formatDate(p.value),
    },
    {
      field: 'gender',
      headerName: '성별',
      width: 90,
      cellRenderer: (p: { value?: string }) =>
        p.value ? (
          <StatusBadge
            label={genderLabel[p.value] ?? p.value}
            variant={p.value === 'MALE' ? 'info' : 'danger'}
          />
        ) : (
          <span>-</span>
        ),
    },
    { field: 'phone', headerName: '연락처', width: 130, valueFormatter: (p) => formatPhoneNumber(p.value) },
    {
      field: 'visit_count',
      headerName: '방문',
      width: 100,
      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end' },
      valueFormatter: (p) => `${p.value}회`,
    },
    {
      field: 'no_show_count',
      headerName: '노쇼',
      width: 100,
      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end' },
      valueFormatter: (p) => `${p.value}회`,
    },
    {
      field: 'cancel_count',
      headerName: '취소',
      width: 100,
      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end' },
      valueFormatter: (p) => `${p.value}회`,
    },
    {
      field: 'refund_count',
      headerName: '환불',
      width: 100,
      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end' },
      valueFormatter: (p) => `${p.value}회`,
    },
    {
      headerName: '미수금/선결제',
      flex: 1,
      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end' },
      valueGetter: (p) => (p.data ? p.data.credit_amount - p.data.unpaid_amount : 0),
      cellRenderer: (p: { value: number }) => (
        <StatusBadge
          label={formatNetBalance(p.value)}
          variant={p.value > 0 ? 'success' : p.value < 0 ? 'warning' : 'neutral'}
        />
      ),
    },
    {
      field: 'last_visited_at',
      headerName: '마지막 방문',
      width: 110,
      valueFormatter: (p) => formatDate(p.value),
    },
    {
      field: 'is_blacklisted',
      headerName: '상태',
      width: 100,
      cellRenderer: (p: { value: boolean }) => (
        <StatusBadge
          label={p.value ? '블랙리스트' : '정상'}
          variant={p.value ? 'danger' : 'success'}
        />
      ),
    },
    {
      field: 'created_by_name',
      headerName: '등록자',
      width: 100,
      valueFormatter: (p) => p.value || '-',
    },
    {
      field: 'updated_by_name',
      headerName: '수정자',
      width: 100,
      valueFormatter: (p) => p.value || '-',
    },
    {
      headerName: '',
      width: 80,
      resizable: false,
      cellRenderer: (p: { data: Customer }) => (
        <button
          className={styles.detailBtn}
          onClick={() => {
            setEditingCustomer(p.data)
            setFormModalOpen(true)
          }}
        >
          <MdSearch size={16} />
        </button>
      ),
    },
  ], [page])

  const handleAdd = () => {
    setEditingCustomer(null)
    setFormModalOpen(true)
  }
  const handleBatchDelete = () => {
    setDeletingCustomer(null)
    setDeleteModalOpen(true)
  }
  const handleMobileDelete = (customer: Customer) => {
    setDeletingCustomer(customer)
    setDeleteModalOpen(true)
  }

  const handleBlacklist = (customer: Customer) => {
    blacklistMut.mutate({
      id: customer.customer_id,
      isBlacklisted: !customer.is_blacklisted,
      reason: customer.blacklist_reason,
    })
  }

  const handleFormSave = (data: CustomerInput) => {
    if (editingCustomer) {
      updateMut.mutate({ id: editingCustomer.customer_id, patch: data })
      if (
        canManage &&
        (data.is_blacklisted !== editingCustomer.is_blacklisted ||
          data.blacklist_reason !== editingCustomer.blacklist_reason)
      ) {
        blacklistMut.mutate({
          id: editingCustomer.customer_id,
          isBlacklisted: data.is_blacklisted,
          reason: data.blacklist_reason,
        })
      }
    } else {
      createMut.mutate(data)
    }
    setFormModalOpen(false)
  }

  // 단건(모바일 카드의 개별 삭제)과 다건(체크박스 선택 삭제)을 같은 흐름으로 통일 —
  // 입력 확인 문구("삭제")와 완료 토스트 문구가 PC/모바일 상관없이 항상 동일하게 나오도록 함
  const handleDeleteConfirm = () => {
    const ids = deletingCustomer ? [deletingCustomer.customer_id] : selectedIds
    setSelectedIds([])
    // 선택 건수만큼 토스트가 쌓이지 않게, 전부 끝난 뒤 결과 요약 하나만 띄움
    Promise.allSettled(ids.map((id) => deleteMut.mutateAsync(id))).then((results) => {
      const failed = results.filter((r) => r.status === 'rejected').length
      if (failed === 0) {
        toast.success(`${ids.length}명 삭제됐어요`)
      } else {
        toast.error(`${ids.length - failed}명 삭제됐고, ${failed}명은 실패했어요`)
      }
    })
    setDeleteModalOpen(false)
  }

  if (isLoading && !customers.length) {
    return <div className={styles.pageLoader}>
      <Spinner />
    </div>
  }

  return (
    <div className={styles.page}>
      <AdminPageHeader
        title="고객 관리"
        subtitle={`총 ${filtered.length}명의 고객이 등록되어 있습니다`}
        hasFilter={hasFilter}
        onFilterOpen={() => setFilterModalOpen(true)}
        onFilterReset={resetFilter}
      >
        {selectedIds.length > 0 && (
          <button className={styles.deleteBtn} onClick={handleBatchDelete}>
            <MdDelete size={16} />
            {selectedIds.length}명 삭제
          </button>
        )}
        <button className={styles.addBtn} onClick={handleAdd}>
          <MdAdd size={18} />
          고객 추가
        </button>
      </AdminPageHeader>

      {/* 모바일: 인라인 필터 */}
      {isMobile && (
        <div ref={mobileFilterRef} className={styles.mobileFilter}>
          <div
            className={`${styles.mobileFilterPanel} ${mobileExpanded ? styles.mobileFilterPanelOpen : ''} ${hasFilter ? styles.mobileFilterPanelActive : ''}`}
          >
            <MdSearch size={18} className={styles.mobileFilterIcon} />
            <input
              className={styles.mobileFilterInput}
              placeholder="이름, 연락처로 검색..."
              value={mobileSearchInput}
              onChange={(e) => handleMobileSearchChange(e.target.value)}
            />
            {hasFilter && (
              <button
                className={styles.mobileResetBtn}
                onClick={resetFilter}
              >
                <MdClose size={14} />
              </button>
            )}
            <span className={styles.mobileFilterDivider} />
            <button
              className={`${styles.mobileExpandToggle} ${isBlacklisted !== undefined ? styles.mobileExpandToggleActive : ''}`}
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
                <span className={styles.mobileExpandLabel}>상태</span>
                <div className={styles.mobileStatusChips}>
                  {BLACKLIST_OPTIONS.map((opt) => (
                    <button
                      key={String(opt.value)}
                      className={`${styles.mobileStatusChip} ${isBlacklisted === opt.value ? styles.mobileStatusChipActive : ''}`}
                      onClick={() => { setIsBlacklisted(opt.value); setPage(0) }}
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
        rowData={pageCustomers}
        columnDefs={colDefs}
        selectable={canManage}
        fixedRows={PAGE_SIZE}
        isFetching={isFetching}
        getRowId={(r) => r.customer_id}
        onRowSelected={(rows) => setSelectedIds(rows.map((r) => r.customer_id))}
      />

      {/* 데스크탑 페이지네이션 */}
      <div className={styles.desktopPagination}>
        <Pagination
          page={page}
          totalPages={totalPages}
          total={filtered.length}
          onChange={setPage}
        />
      </div>

      {/* 모바일 하단 고정 페이지네이션 바 */}
      {isMobile && (
        <div
          className={styles.mobilePaginationBar}
          style={isTrulyMobile ? {} : { left: sidebarOpen ? '270px' : '64px' }}
        >
          <Pagination
            page={page}
            totalPages={totalPages}
            total={filtered.length}
            onChange={setPage}
          />
        </div>
      )}

      {/* 모바일: 카드 */}
      <div className={`${styles.cardList}${isFetching ? ` ${styles.contentFading}` : ''}`}>
        {pageCustomers.map((customer) => (
          <div
            key={customer.customer_id}
            className={`${styles.card} ${customer.is_blacklisted ? styles.cardBlacklisted : ''}`}
          >
            <div className={styles.cardHeader}>
              <div className={styles.cardLeft}>
                <span className={styles.cardName}>{customer.name}</span>
                <StatusBadge
                  label={customer.is_blacklisted ? '블랙리스트' : '정상'}
                  variant={customer.is_blacklisted ? 'danger' : 'success'}
                />
                {customer.credit_amount - customer.unpaid_amount !== 0 && (
                  <StatusBadge
                    label={customer.credit_amount - customer.unpaid_amount > 0 ? '선결제' : '미수금'}
                    variant={customer.credit_amount - customer.unpaid_amount > 0 ? 'success' : 'warning'}
                  />
                )}
              </div>
              <div className={styles.cardBtns}>
                <button
                  className={styles.detailBtn}
                  onClick={() => {
                    setEditingCustomer(customer)
                    setFormModalOpen(true)
                  }}
                >
                  <MdSearch size={16} />
                </button>
                {canManage && (
                  <button
                    className={`${styles.blacklistBtn} ${customer.is_blacklisted ? styles.blacklistBtnActive : ''}`}
                    onClick={() => handleBlacklist(customer)}
                  >
                    <MdBlock size={16} />
                  </button>
                )}
                {canManage && (
                  <button
                    className={styles.deleteBtnSm}
                    onClick={() => handleMobileDelete(customer)}
                  >
                    <MdDelete size={16} />
                  </button>
                )}
              </div>
            </div>
            <div className={styles.cardBody}>
              {(customer.birth_date || customer.gender) && (
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>생년월일 / 성별</span>
                  <span className={styles.cardValue}>
                    {formatDate(customer.birth_date)}
                    {customer.gender ? ` / ${genderLabel[customer.gender] ?? customer.gender}` : ''}
                  </span>
                </div>
              )}
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>연락처</span>
                <span className={styles.cardValue}>{formatPhoneNumber(customer.phone)}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>방문 / 노쇼 / 취소 / 환불</span>
                <span className={styles.cardValue}>
                  {customer.visit_count}회 / {customer.no_show_count}회 /{' '}
                  {customer.cancel_count}회 / {customer.refund_count}회
                </span>
              </div>
              {customer.credit_amount - customer.unpaid_amount !== 0 && (
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>미수금/선결제</span>
                  <span className={
                    customer.credit_amount - customer.unpaid_amount > 0
                      ? styles.cardValueGood
                      : styles.cardValueUnpaid
                  }>
                    {formatNetBalance(customer.credit_amount - customer.unpaid_amount)}
                    {customer.unpaid_amount > 0 && ` (${customer.unpaid_count}건)`}
                  </span>
                </div>
              )}
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>마지막 방문</span>
                <span className={styles.cardValue}>
                  {formatDate(customer.last_visited_at)}
                </span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>등록자 / 수정자</span>
                <span className={styles.cardValue}>
                  {customer.created_by_name || '-'} / {customer.updated_by_name || '-'}
                </span>
              </div>
              {customer.memo && (
                <div className={styles.cardMemo}>
                  <span className={styles.cardMemoLabel}>📌 메모</span>
                  <p className={styles.cardMemoText}>{customer.memo}</p>
                </div>
              )}
            </div>
          </div>
        ))}
        <button className={styles.fab} onClick={handleAdd}>
          <MdAdd size={24} />
        </button>
      </div>

      {!isMobile && (
        <FilterPanel
          isOpen={filterModalOpen}
          onClose={() => setFilterModalOpen(false)}
          searchPlaceholder="이름, 연락처로 검색..."
          searchValue={search}
          onSearchChange={(v) => { setSearch(v); setPage(0) }}
          bubbles={[{
            label: '상태',
            value: isBlacklisted,
            options: [
              { label: '전체', value: undefined },
              { label: '정상', value: false },
              { label: '블랙리스트', value: true },
            ],
            onChange: (v) => { setIsBlacklisted(v as boolean | undefined); setPage(0) },
          }]}
        />
      )}

      <CustomerFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        customer={editingCustomer}
        canManage={canManage}
        onSave={handleFormSave}
      />
      <CustomerDeleteModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
        count={deletingCustomer ? 1 : selectedIds.length}
        customerName={deletingCustomer?.name}
      />
    </div>
  )
}
