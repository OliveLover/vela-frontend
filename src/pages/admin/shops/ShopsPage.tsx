import type {
  ColDef,
  GridReadyEvent,
  RowSelectedEvent,
} from 'ag-grid-community'
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import { useCallback, useRef, useState } from 'react'
import { MdDelete, MdSearch } from 'react-icons/md'
import ShopDeleteModal from './ShopDeleteModal.tsx'
import ShopDetailModal from './ShopDetailModal.tsx'
import styles from './ShopsPage.module.css'

ModuleRegistry.registerModules([AllCommunityModule])

export interface Shop {
  shop_id: string
  name: string
  is_active: boolean
  plan_name?: string
  // 사업자 정보
  business_number?: string
  business_name?: string
  representative_name?: string
  business_address?: string
  business_type?: string
  business_item?: string
  business_cert_url?: string
  created_at: string
}

const dummyShops: Shop[] = [
  {
    shop_id: '1',
    name: '헤어샵 강남',
    is_active: true,
    plan_name: 'Basic',
    business_number: '123-45-67890',
    business_name: '헤어샵강남(주)',
    representative_name: '김철수',
    business_address: '서울시 강남구 테헤란로 123',
    business_type: '서비스업',
    business_item: '미용업',
    created_at: '2025-01-01',
  },
  {
    shop_id: '2',
    name: '뷰티살롱',
    is_active: true,
    plan_name: 'Pro',
    business_number: '234-56-78901',
    business_name: '뷰티살롱(주)',
    representative_name: '이영희',
    business_address: '서울시 마포구 홍대입구로 45',
    business_type: '서비스업',
    business_item: '미용업',
    created_at: '2025-02-01',
  },
  {
    shop_id: '3',
    name: '네일아트',
    is_active: false,
    plan_name: 'Free',
    created_at: '2025-03-01',
  },
]

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('ko-KR')
}

export default function ShopsPage() {
  const gridRef = useRef<AgGridReact>(null)
  const [shops, setShops] = useState<Shop[]>(dummyShops)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [selectedShop, setSelectedShop] = useState<Shop | null>(null)
  const [deletingShop, setDeletingShop] = useState<Shop | null>(null)

  const colDefs: ColDef<Shop>[] = [
    {
      checkboxSelection: true,
      headerCheckboxSelection: true,
      width: 48,
      resizable: false,
      pinned: 'left',
    },
    { field: 'name', headerName: '매장명', flex: 2 },
    {
      field: 'plan_name',
      headerName: '플랜',
      flex: 1,
      valueFormatter: (p) => p.value ?? '-',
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
      field: 'created_at',
      headerName: '가입일',
      flex: 1,
      valueFormatter: (p) => formatDate(p.value),
    },
    {
      headerName: '',
      width: 80,
      resizable: false,
      cellRenderer: (p: { data: Shop }) => (
        <button
          className={styles.detailBtn}
          onClick={() => {
            setSelectedShop(p.data)
            setDetailModalOpen(true)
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

  const onRowSelected = useCallback((e: RowSelectedEvent<Shop>) => {
    const selected = e.api.getSelectedRows().map((r) => r.shop_id)
    setSelectedIds(selected)
  }, [])

  const handleBatchDelete = () => {
    setDeletingShop(null)
    setDeleteModalOpen(true)
  }

  const handleMobileDelete = (shop: Shop) => {
    setDeletingShop(shop)
    setDeleteModalOpen(true)
  }

  const handleSave = (data: Partial<Shop>) => {
    setShops((prev) =>
      prev.map((b) =>
        b.shop_id === selectedShop?.shop_id ? { ...b, ...data } : b
      )
    )
    setDetailModalOpen(false)
  }

  const handleDeleteConfirm = () => {
    if (deletingShop) {
      setShops((prev) => prev.filter((b) => b.shop_id !== deletingShop.shop_id))
    } else {
      setShops((prev) => prev.filter((b) => !selectedIds.includes(b.shop_id)))
      setSelectedIds([])
    }
    setDeleteModalOpen(false)
  }

  const deleteCount = deletingShop ? 1 : selectedIds.length

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>매장 관리</h1>
          <p className={styles.subtitle}>매장을 관리합니다</p>
        </div>
        <div className={styles.actions}>
          {selectedIds.length > 0 && (
            <button className={styles.deleteBtn} onClick={handleBatchDelete}>
              <MdDelete size={16} />
              {selectedIds.length}개 삭제
            </button>
          )}
        </div>
      </div>

      {/* PC: AG Grid */}
      <div className={`${styles.gridWrap} ag-theme-quartz`}>
        <AgGridReact
          ref={gridRef}
          rowData={shops}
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
        {shops.map((shop) => (
          <div key={shop.shop_id} className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.cardLeft}>
                <span className={styles.cardName}>{shop.name}</span>
                <span
                  className={
                    shop.is_active ? styles.badgeActive : styles.badgeInactive
                  }
                >
                  {shop.is_active ? '활성' : '비활성'}
                </span>
              </div>
              <div className={styles.cardBtns}>
                <button
                  className={styles.detailBtn}
                  onClick={() => {
                    setSelectedShop(shop)
                    setDetailModalOpen(true)
                  }}
                >
                  <MdSearch size={16} />
                </button>
                <button
                  className={styles.deleteBtnSm}
                  onClick={() => handleMobileDelete(shop)}
                >
                  <MdDelete size={16} />
                </button>
              </div>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>플랜</span>
                <span className={styles.cardValue}>
                  {shop.plan_name ?? '-'}
                </span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>가입일</span>
                <span className={styles.cardValue}>
                  {formatDate(shop.created_at)}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <ShopDetailModal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        shop={selectedShop}
        onSave={handleSave}
      />

      <ShopDeleteModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
        count={deleteCount}
        shopName={deletingShop?.name}
      />
    </div>
  )
}
