import type {
  ColDef,
  GridReadyEvent,
  RowSelectedEvent,
} from 'ag-grid-community'
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import { useCallback, useRef, useState } from 'react'
import { MdAdd, MdDelete, MdSearch } from 'react-icons/md'
import ServiceDeleteModal from './ServiceDeleteModal.tsx'
import ServiceFormModal from './ServiceFormModal.tsx'
import styles from './ServicesPage.module.css'

ModuleRegistry.registerModules([AllCommunityModule])

export interface Service {
  service_id: string
  name: string
  price: number
  duration_minutes: number
  is_active: boolean
  created_at: string
}

const dummyServices: Service[] = [
  {
    service_id: '1',
    name: '커트',
    price: 30000,
    duration_minutes: 60,
    is_active: true,
    created_at: '2025-01-01',
  },
  {
    service_id: '2',
    name: '염색',
    price: 80000,
    duration_minutes: 120,
    is_active: true,
    created_at: '2025-01-01',
  },
  {
    service_id: '3',
    name: '파마',
    price: 100000,
    duration_minutes: 150,
    is_active: true,
    created_at: '2025-01-01',
  },
  {
    service_id: '4',
    name: '클리닉',
    price: 50000,
    duration_minutes: 60,
    is_active: false,
    created_at: '2025-01-01',
  },
]

function formatPrice(price: number) {
  return `₩${price.toLocaleString()}`
}

function formatDuration(minutes: number) {
  if (minutes < 60) return `${minutes}분`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m > 0 ? `${h}시간 ${m}분` : `${h}시간`
}

export default function ServicesPage() {
  const gridRef = useRef<AgGridReact>(null)
  const [services, setServices] = useState<Service[]>(dummyServices)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [formModalOpen, setFormModalOpen] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [editingService, setEditingService] = useState<Service | null>(null)
  const [deletingService, setDeletingService] = useState<Service | null>(null)

  const colDefs: ColDef<Service>[] = [
    {
      checkboxSelection: true,
      headerCheckboxSelection: true,
      width: 48,
      resizable: false,
      pinned: 'left',
    },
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
        <span className={p.value ? styles.badgeActive : styles.badgeInactive}>
          {p.value ? '활성' : '비활성'}
        </span>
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

  const onGridReady = (e: GridReadyEvent) => {
    e.api.sizeColumnsToFit()
  }

  const onRowSelected = useCallback((e: RowSelectedEvent<Service>) => {
    const selected = e.api.getSelectedRows().map((r) => r.service_id)
    setSelectedIds(selected)
  }, [])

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

  const handleFormSave = (data: Omit<Service, 'service_id' | 'created_at'>) => {
    if (editingService) {
      setServices((prev) =>
        prev.map((s) =>
          s.service_id === editingService.service_id ? { ...s, ...data } : s
        )
      )
    } else {
      setServices((prev) => [
        ...prev,
        {
          ...data,
          service_id: String(Date.now()),
          created_at: new Date().toISOString(),
        },
      ])
    }
    setFormModalOpen(false)
  }

  const handleDeleteConfirm = () => {
    if (deletingService) {
      setServices((prev) =>
        prev.filter((s) => s.service_id !== deletingService.service_id)
      )
    } else {
      setServices((prev) =>
        prev.filter((s) => !selectedIds.includes(s.service_id))
      )
      setSelectedIds([])
    }
    setDeleteModalOpen(false)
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
      <div className={`${styles.gridWrap} ag-theme-quartz`}>
        <AgGridReact
          ref={gridRef}
          rowData={services}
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
        {services.map((service) => (
          <div key={service.service_id} className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.cardLeft}>
                <span className={styles.cardName}>{service.name}</span>
                <span
                  className={
                    service.is_active
                      ? styles.badgeActive
                      : styles.badgeInactive
                  }
                >
                  {service.is_active ? '활성' : '비활성'}
                </span>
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
