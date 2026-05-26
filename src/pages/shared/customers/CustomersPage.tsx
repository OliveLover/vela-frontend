import type {
  ColDef,
  GridReadyEvent,
  RowSelectedEvent,
} from 'ag-grid-community'
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import { useCallback, useRef, useState } from 'react'
import { MdAdd, MdBlock, MdDelete, MdSearch } from 'react-icons/md'
import { useAgTheme } from '../../../utils/agTheme.ts'
import CustomerDeleteModal from './CustomerDeleteModal.tsx'
import CustomerFormModal from './CustomerFormModal.tsx'
import styles from './CustomersPage.module.css'

ModuleRegistry.registerModules([AllCommunityModule])

export interface Customer {
  customer_id: string
  name: string
  phone: string
  memo?: string
  visit_count: number
  no_show_count: number
  cancel_count: number
  unpaid_amount: number
  unpaid_count: number
  last_visited_at?: string
  is_blacklisted: boolean
  blacklist_reason?: string
  created_at: string
}

const dummyCustomers: Customer[] = [
  {
    customer_id: '1',
    name: '김민지',
    phone: '010-1234-5678',
    memo: '단골 고객, 커트 선호',
    visit_count: 12,
    no_show_count: 0,
    cancel_count: 1,
    unpaid_amount: 0,
    unpaid_count: 0,
    last_visited_at: '2026-05-10',
    is_blacklisted: false,
    created_at: '2025-01-15',
  },
  {
    customer_id: '2',
    name: '이수진',
    phone: '010-2345-6789',
    memo: '',
    visit_count: 3,
    no_show_count: 2,
    cancel_count: 1,
    unpaid_amount: 80000,
    unpaid_count: 1,
    last_visited_at: '2026-04-20',
    is_blacklisted: true,
    blacklist_reason: '노쇼 반복',
    created_at: '2025-03-01',
  },
  {
    customer_id: '3',
    name: '박지현',
    phone: '010-3456-7890',
    memo: '염색 알러지 있음',
    visit_count: 7,
    no_show_count: 0,
    cancel_count: 0,
    unpaid_amount: 30000,
    unpaid_count: 1,
    last_visited_at: '2026-05-18',
    is_blacklisted: false,
    created_at: '2025-02-10',
  },
]

function formatDate(date?: string) {
  if (!date) return '-'
  return new Date(date).toLocaleDateString('ko-KR')
}

function formatPrice(amount: number) {
  return `₩${amount.toLocaleString()}`
}

export default function CustomersPage() {
  const gridRef = useRef<AgGridReact>(null)
  const [customers, setCustomers] = useState<Customer[]>(dummyCustomers)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [formModalOpen, setFormModalOpen] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null)
  const [deletingCustomer, setDeletingCustomer] = useState<Customer | null>(
    null
  )
  const agTheme = useAgTheme()

  const colDefs: ColDef<Customer>[] = [
    { field: 'name', headerName: '이름', flex: 1 },
    { field: 'phone', headerName: '전화번호', flex: 1 },
    {
      field: 'visit_count',
      headerName: '방문',
      width: 80,
      valueFormatter: (p) => `${p.value}회`,
    },
    {
      field: 'no_show_count',
      headerName: '노쇼',
      width: 80,
      valueFormatter: (p) => `${p.value}회`,
    },
    {
      field: 'cancel_count',
      headerName: '취소',
      width: 80,
      valueFormatter: (p) => `${p.value}회`,
    },
    {
      field: 'unpaid_amount',
      headerName: '미수금',
      flex: 1,
      cellRenderer: (p: { data: Customer }) =>
        p.data.unpaid_amount > 0 ? (
          <span className={styles.badgeUnpaid}>
            {formatPrice(p.data.unpaid_amount)}
          </span>
        ) : (
          <span>-</span>
        ),
    },
    {
      field: 'last_visited_at',
      headerName: '마지막 방문',
      flex: 1,
      valueFormatter: (p) => formatDate(p.value),
    },
    {
      field: 'is_blacklisted',
      headerName: '상태',
      width: 100,
      cellRenderer: (p: { value: boolean }) => (
        <span className={p.value ? styles.badgeBlacklist : styles.badgeNormal}>
          {p.value ? '블랙리스트' : '정상'}
        </span>
      ),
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
  ]

  const onGridReady = (e: GridReadyEvent) => e.api.sizeColumnsToFit()

  const onRowSelected = useCallback((e: RowSelectedEvent<Customer>) => {
    const selected = e.api.getSelectedRows().map((r) => r.customer_id)
    setSelectedIds(selected)
  }, [])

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
    setCustomers((prev) =>
      prev.map((c) =>
        c.customer_id === customer.customer_id
          ? { ...c, is_blacklisted: !c.is_blacklisted }
          : c
      )
    )
  }

  const handleFormSave = (
    data: Omit<
      Customer,
      | 'customer_id'
      | 'created_at'
      | 'visit_count'
      | 'no_show_count'
      | 'cancel_count'
      | 'unpaid_amount'
      | 'unpaid_count'
    >
  ) => {
    if (editingCustomer) {
      setCustomers((prev) =>
        prev.map((c) =>
          c.customer_id === editingCustomer.customer_id ? { ...c, ...data } : c
        )
      )
    } else {
      setCustomers((prev) => [
        ...prev,
        {
          ...data,
          customer_id: String(Date.now()),
          visit_count: 0,
          no_show_count: 0,
          cancel_count: 0,
          unpaid_amount: 0,
          unpaid_count: 0,
          created_at: new Date().toISOString(),
        },
      ])
    }
    setFormModalOpen(false)
  }

  const handleDeleteConfirm = () => {
    if (deletingCustomer) {
      setCustomers((prev) =>
        prev.filter((c) => c.customer_id !== deletingCustomer.customer_id)
      )
    } else {
      setCustomers((prev) =>
        prev.filter((c) => !selectedIds.includes(c.customer_id))
      )
      setSelectedIds([])
    }
    setDeleteModalOpen(false)
  }

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>고객 관리</h1>
          <p className={styles.subtitle}>매장 고객을 조회하고 관리합니다</p>
        </div>
        <div className={styles.actions}>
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
        </div>
      </div>

      <div className={styles.gridWrap}>
        <AgGridReact
          ref={gridRef}
          rowData={customers}
          columnDefs={colDefs}
          onRowSelected={onRowSelected}
          onGridReady={onGridReady}
          domLayout="autoHeight"
          theme={agTheme}
          rowSelection={{ mode: 'multiRow', enableClickSelection: false }}
        />
      </div>

      <div className={styles.cardList}>
        {customers.map((customer) => (
          <div
            key={customer.customer_id}
            className={`${styles.card} ${customer.is_blacklisted ? styles.cardBlacklisted : ''}`}
          >
            <div className={styles.cardHeader}>
              <div className={styles.cardLeft}>
                <span className={styles.cardName}>{customer.name}</span>
                <span
                  className={
                    customer.is_blacklisted
                      ? styles.badgeBlacklist
                      : styles.badgeNormal
                  }
                >
                  {customer.is_blacklisted ? '블랙리스트' : '정상'}
                </span>
                {customer.unpaid_amount > 0 && (
                  <span className={styles.badgeUnpaid}>미수금</span>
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
                <button
                  className={`${styles.blacklistBtn} ${customer.is_blacklisted ? styles.blacklistBtnActive : ''}`}
                  onClick={() => handleBlacklist(customer)}
                >
                  <MdBlock size={16} />
                </button>
                <button
                  className={styles.deleteBtnSm}
                  onClick={() => handleMobileDelete(customer)}
                >
                  <MdDelete size={16} />
                </button>
              </div>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>전화번호</span>
                <span className={styles.cardValue}>{customer.phone}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>방문 / 노쇼 / 취소</span>
                <span className={styles.cardValue}>
                  {customer.visit_count}회 / {customer.no_show_count}회 /{' '}
                  {customer.cancel_count}회
                </span>
              </div>
              {customer.unpaid_amount > 0 && (
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>미수금</span>
                  <span className={styles.cardValueUnpaid}>
                    {formatPrice(customer.unpaid_amount)} (
                    {customer.unpaid_count}건)
                  </span>
                </div>
              )}
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>마지막 방문</span>
                <span className={styles.cardValue}>
                  {formatDate(customer.last_visited_at)}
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

      <CustomerFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        customer={editingCustomer}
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
