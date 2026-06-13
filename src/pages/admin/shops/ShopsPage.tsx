import type { ColDef } from 'ag-grid-community'
import { useState } from 'react'
import { MdDelete, MdSearch } from 'react-icons/md'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import {
  useDeleteShop,
  useShops,
  useUpdateShop,
} from '../../../features/admin/shops/api/useShops.ts'
import type { Shop } from '../../../features/admin/shops/types.ts'
import ShopDeleteModal from './ShopDeleteModal.tsx'
import ShopDetailModal from './ShopDetailModal.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import styles from './ShopsPage.module.css'

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('ko-KR')
}

export default function ShopsPage() {
  const { data: shops = [], isLoading } = useShops()
  const updateMut = useUpdateShop()
  const deleteMut = useDeleteShop()
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [selectedShop, setSelectedShop] = useState<Shop | null>(null)
  const [deletingShop, setDeletingShop] = useState<Shop | null>(null)

  const colDefs: ColDef<Shop>[] = [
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
        <StatusBadge
          label={p.value ? '활성' : '비활성'}
          variant={p.value ? 'success' : 'neutral'}
        />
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

  const handleBatchDelete = () => {
    setDeletingShop(null)
    setDeleteModalOpen(true)
  }

  const handleMobileDelete = (shop: Shop) => {
    setDeletingShop(shop)
    setDeleteModalOpen(true)
  }

  const handleSave = (data: Partial<Shop>) => {
    if (selectedShop) {
      updateMut.mutate({ id: selectedShop.shop_id, patch: data })
    }
    setDetailModalOpen(false)
  }

  const handleDeleteConfirm = () => {
    if (deletingShop) {
      deleteMut.mutate(deletingShop.shop_id)
    } else {
      selectedIds.forEach((id) => deleteMut.mutate(id))
      setSelectedIds([])
    }
    setDeleteModalOpen(false)
  }

  const deleteCount = deletingShop ? 1 : selectedIds.length

  if (isLoading) return <div className={styles.pageLoader}>
      <Spinner />
    </div>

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
      <DataGrid
        rowData={shops}
        columnDefs={colDefs}
        selectable
        pagination
        onRowSelected={(rows) => setSelectedIds(rows.map((r) => r.shop_id))}
      />

      {/* 모바일: 카드 */}
      <div className={styles.cardList}>
        {shops.map((shop) => (
          <div key={shop.shop_id} className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.cardLeft}>
                <span className={styles.cardName}>{shop.name}</span>
                <StatusBadge
                  label={shop.is_active ? '활성' : '비활성'}
                  variant={shop.is_active ? 'success' : 'neutral'}
                />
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
