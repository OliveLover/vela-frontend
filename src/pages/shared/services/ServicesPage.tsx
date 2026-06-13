import type { ColDef } from 'ag-grid-community'
import { useState } from 'react'
import { MdAdd, MdDelete, MdSearch } from 'react-icons/md'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import {
  useCreateService,
  useDeleteService,
  useServices,
  useUpdateService,
} from '../../../features/services/api/useServices.ts'
import type { Service, ServiceInput } from '../../../features/services/types.ts'
import { useAuthStore } from '../../../store/authStore.ts'
import { formatDuration, formatPrice } from '../../../utils/format.ts'
import ServiceDeleteModal from './ServiceDeleteModal.tsx'
import ServiceFormModal from './ServiceFormModal.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import styles from './ServicesPage.module.css'

export default function ServicesPage() {
  const { user } = useAuthStore()
  const shopId = user?.shopId ?? 'shop-1'
  const { data: services = [], isLoading } = useServices(shopId)
  const createMut = useCreateService(shopId)
  const updateMut = useUpdateService(shopId)
  const deleteMut = useDeleteService(shopId)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [formModalOpen, setFormModalOpen] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [editingService, setEditingService] = useState<Service | null>(null)
  const [deletingService, setDeletingService] = useState<Service | null>(null)

  const colDefs: ColDef<Service>[] = [
    { field: 'name', headerName: '서비스명', flex: 2 },
    {
      field: 'price',
      headerName: '가격',
      flex: 1,
      valueFormatter: (p) => formatPrice(p.value),
    },
    {
      field: 'duration_minutes',
      headerName: '소요 시간',
      flex: 1,
      valueFormatter: (p) => formatDuration(p.value),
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
      headerName: '',
      width: 80,
      resizable: false,
      cellRenderer: (p: { data: Service }) => (
        <button
          className={styles.detailBtn}
          onClick={() => {
            setEditingService(p.data)
            setFormModalOpen(true)
          }}
        >
          <MdSearch size={16} />
        </button>
      ),
    },
  ]

  const handleAdd = () => {
    setEditingService(null)
    setFormModalOpen(true)
  }

  const handleBatchDelete = () => {
    setDeletingService(null)
    setDeleteModalOpen(true)
  }

  const handleMobileDelete = (service: Service) => {
    setDeletingService(service)
    setDeleteModalOpen(true)
  }

  const handleFormSave = (data: ServiceInput) => {
    if (editingService) {
      updateMut.mutate({ id: editingService.service_id, patch: data })
    } else {
      createMut.mutate({ ...data, shop_id: shopId })
    }
    setFormModalOpen(false)
  }

  const handleDeleteConfirm = () => {
    if (deletingService) {
      deleteMut.mutate(deletingService.service_id)
    } else {
      selectedIds.forEach((id) => deleteMut.mutate(id))
      setSelectedIds([])
    }
    setDeleteModalOpen(false)
  }

  if (isLoading) {
    return <div className={styles.pageLoader}>
      <Spinner />
    </div>
  }

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>서비스 관리</h1>
          <p className={styles.subtitle}>제공하는 시술 메뉴를 관리합니다</p>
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
            서비스 추가
          </button>
        </div>
      </div>

      {/* PC: AG Grid */}
      <DataGrid
        rowData={services}
        columnDefs={colDefs}
        selectable
        pagination
        onRowSelected={(rows) => setSelectedIds(rows.map((r) => r.service_id))}
      />

      {/* 모바일: 카드 */}
      <div className={styles.cardList}>
        {services.map((service) => (
          <div key={service.service_id} className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.cardLeft}>
                <span className={styles.cardName}>{service.name}</span>
                <StatusBadge
                  label={service.is_active ? '활성' : '비활성'}
                  variant={service.is_active ? 'success' : 'neutral'}
                />
              </div>
              <div className={styles.cardBtns}>
                <button
                  className={styles.detailBtn}
                  onClick={() => {
                    setEditingService(service)
                    setFormModalOpen(true)
                  }}
                >
                  <MdSearch size={16} />
                </button>
                <button
                  className={styles.deleteBtnSm}
                  onClick={() => handleMobileDelete(service)}
                >
                  <MdDelete size={16} />
                </button>
              </div>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>가격</span>
                <span className={styles.cardValue}>
                  {formatPrice(service.price)}
                </span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>소요 시간</span>
                <span className={styles.cardValue}>
                  {formatDuration(service.duration_minutes)}
                </span>
              </div>
            </div>
          </div>
        ))}

        <button className={styles.fab} onClick={handleAdd}>
          <MdAdd size={24} />
        </button>
      </div>

      <ServiceFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        service={editingService}
        onSave={handleFormSave}
      />

      <ServiceDeleteModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
        count={deletingService ? 1 : selectedIds.length}
        serviceName={deletingService?.name}
      />
    </div>
  )
}
