import { useQueryClient } from '@tanstack/react-query'
import type { ColDef } from 'ag-grid-community'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import {
  MdClose,
  MdKeyboardArrowDown,
  MdSearch,
  MdTune,
} from 'react-icons/md'
import { qk } from '../../../api/queryKeys.ts'
import DataGrid from '../../../components/grid/DataGrid.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import PulseDot from '../../../components/ui/dot/PulseDot.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import Pagination from '../../../components/ui/pagination/Pagination.tsx'
import { getShops } from '../../../features/admin/shops/api/shops.api.ts'
import {
  useShops,
  useUpdateShop,
} from '../../../features/admin/shops/api/useShops.ts'
import type { Shop } from '../../../features/admin/shops/types.ts'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import { getPageState, savePageState } from '../../../store/pageStateStore.ts'
import { toast } from '../../../store/toastStore.ts'
import { useUIStore } from '../../../store/uiStore.ts'
import ShopDetailModal from './ShopDetailModal.tsx'
import ShopFilterPanel from './ShopFilterPanel.tsx'
import styles from './ShopsPage.module.css'

const PAGE_SIZE = 16

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('ko-KR')
}

type ShopsPageState = { page: number; name?: string; isActive?: boolean }

export default function ShopsPage() {
  const location = useLocation()
  const fromPin = (location.state as { fromPin?: boolean } | null)?.fromPin === true
  const saved = fromPin ? getPageState<ShopsPageState>(location.pathname) : undefined

  const isMobile = useIsMobile(1279)
  const isTrulyMobile = useIsMobile(767)
  const { sidebarOpen } = useUIStore()
  const mobileDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [page, setPage] = useState(saved?.page ?? 0)
  const [name, setName] = useState<string | undefined>(saved?.name)
  const [isActive, setIsActive] = useState<boolean | undefined>(saved?.isActive)
  const [filterModalOpen, setFilterModalOpen] = useState(false)
  const [mobileNameInput, setMobileNameInput] = useState('')
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const mobileFilterRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!mobileExpanded) return
    const handler = (e: MouseEvent) => {
      if (!mobileFilterRef.current?.contains(e.target as Node))
        setMobileExpanded(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [mobileExpanded])

  useEffect(() => {
    setMobileNameInput(name ?? '')
  }, [name])

  const handleMobileNameChange = (value: string) => {
    setMobileNameInput(value)
    if (mobileDebounceRef.current) clearTimeout(mobileDebounceRef.current)
    mobileDebounceRef.current = setTimeout(() => {
      setName(value.trim() || undefined)
      setPage(0)
    }, 300)
  }

  const queryClient = useQueryClient()
  const { data, isLoading, isFetching } = useShops(page, PAGE_SIZE, name, isActive)
  const items = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      const isTyping =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        (e.target as HTMLElement).isContentEditable

      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault()
        if (!isMobile) setFilterModalOpen(true)
        return
      }

      if (e.key === 'Backspace' && !filterModalOpen && !isTyping) {
        setName(undefined)
        setIsActive(undefined)
        setPage(0)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [filterModalOpen, isMobile])

  useEffect(() => {
    if (page < totalPages - 1) {
      queryClient.prefetchQuery({
        queryKey: qk.shops.list(page + 1, PAGE_SIZE, name, isActive),
        queryFn: () =>
          getShops({
            page: page + 1,
            size: PAGE_SIZE,
            name,
            is_active: isActive === undefined ? undefined : String(isActive),
          }),
      })
    }
    if (page > 0) {
      queryClient.prefetchQuery({
        queryKey: qk.shops.list(page - 1, PAGE_SIZE, name, isActive),
        queryFn: () =>
          getShops({
            page: page - 1,
            size: PAGE_SIZE,
            name,
            is_active: isActive === undefined ? undefined : String(isActive),
          }),
      })
    }
  }, [page, totalPages, name, isActive, queryClient])

  useEffect(() => {
    savePageState(location.pathname, { page, name, isActive })
  }, [page, name, isActive, location.pathname])

  const handleFilterApply = (
    newName: string | undefined,
    newIsActive: boolean | undefined
  ) => {
    setName(newName)
    setIsActive(newIsActive)
    setPage(0)
  }

  const updateMut = useUpdateShop()
  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [selectedShop, setSelectedShop] = useState<Shop | null>(null)

  const colDefs = useMemo<ColDef<Shop>[]>(() => [
    { field: 'name', headerName: '매장명', flex: 2 },
    { field: 'slug', headerName: 'Slug', flex: 1 },
    {
      field: 'plan_name',
      headerName: '플랜',
      flex: 1,
      valueFormatter: (p) => p.value ?? '-',
    },
    {
      field: 'owner_name',
      headerName: '대표자',
      flex: 1,
      valueFormatter: (p) => p.value ?? '-',
    },
    {
      field: 'business_cert_url',
      headerName: '사업자등록증',
      width: 110,
      cellRenderer: (p: { value: string | undefined }) => (
        <StatusBadge
          label={p.value ? '등록' : '미등록'}
          variant={p.value ? 'success' : 'neutral'}
        />
      ),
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
          className={styles.editBtn}
          onClick={() => {
            setSelectedShop(p.data)
            setDetailModalOpen(true)
          }}
        >
          <MdSearch size={16} />
        </button>
      ),
    },
  ], [])

  const handleSave = (data: Partial<Shop>) => {
    if (!selectedShop) return
    updateMut.mutate(
      { id: selectedShop.shop_id, patch: data },
      {
        onSuccess: () => toast.success('저장됐어요'),
        onError: () => toast.error('저장에 실패했어요'),
      }
    )
    setDetailModalOpen(false)
  }

  const hasFilter = name !== undefined || isActive !== undefined

  if (isLoading && !data) return (
    <div className={styles.pageLoader}>
      <Spinner />
    </div>
  )

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>매장 관리</h1>
          <p className={styles.subtitle}>총 {total}개의 매장이 등록되어 있습니다</p>
        </div>
        <div className={styles.actions}>
          <button
            className={`${styles.filterBtn} ${hasFilter ? styles.filterBtnActive : ''}`}
            onClick={() => setFilterModalOpen(true)}
            title="필터 (Ctrl+F / ⌘F)"
          >
            <MdTune size={18} />
            {hasFilter && <PulseDot variant="adaptive" />}
          </button>
          {hasFilter && (
            <button
              className={styles.filterResetBtn}
              onClick={() => {
                setName(undefined)
                setIsActive(undefined)
                setPage(0)
              }}
              title="필터 초기화"
            >
              <MdClose size={14} />
              초기화
            </button>
          )}
        </div>
      </div>

      {/* 모바일: 인라인 필터 */}
      {isMobile && (
        <div ref={mobileFilterRef} className={styles.mobileFilter}>
          <div
            className={`${styles.mobileFilterPanel} ${mobileExpanded ? styles.mobileFilterPanelOpen : ''} ${hasFilter ? styles.mobileFilterPanelActive : ''}`}
          >
            <MdSearch size={18} className={styles.mobileFilterIcon} />
            <input
              className={styles.mobileFilterInput}
              placeholder="매장명, slug, 대표자명으로 검색..."
              value={mobileNameInput}
              onChange={(e) => handleMobileNameChange(e.target.value)}
            />
            {hasFilter && (
              <button
                className={styles.mobileResetBtn}
                onClick={() => {
                  setName(undefined)
                  setIsActive(undefined)
                  setPage(0)
                  setMobileNameInput('')
                }}
              >
                <MdClose size={14} />
              </button>
            )}
            <span className={styles.mobileFilterDivider} />
            <button
              className={`${styles.mobileExpandToggle} ${isActive !== undefined ? styles.mobileExpandToggleActive : ''}`}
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
                  {(
                    [
                      { label: '전체', value: undefined },
                      { label: '활성', value: true },
                      { label: '비활성', value: false },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={String(opt.value)}
                      className={`${styles.mobileStatusChip} ${isActive === opt.value ? styles.mobileStatusChipActive : ''}`}
                      onClick={() => {
                        setIsActive(opt.value)
                        setPage(0)
                      }}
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
      <div className={isFetching ? styles.contentFading : undefined}>
        <DataGrid
          rowData={items}
          columnDefs={colDefs}
          fixedRows={PAGE_SIZE}
        />
      </div>

      {/* 데스크탑: 인라인 페이지네이션 */}
      <div className={styles.desktopPagination}>
        <Pagination
          page={page}
          totalPages={totalPages}
          total={total}
          onChange={setPage}
        />
      </div>

      {/* 모바일: 하단 고정 페이지네이션 바 */}
      {isMobile && (
        <div
          className={styles.mobilePaginationBar}
          style={isTrulyMobile ? {} : { left: sidebarOpen ? '270px' : '64px' }}
        >
          <Pagination
            page={page}
            totalPages={totalPages}
            total={total}
            onChange={setPage}
          />
        </div>
      )}

      {/* 모바일: 카드 */}
      <div className={`${styles.cardList}${isFetching ? ` ${styles.contentFading}` : ''}`}>
        {items.map((shop) => (
          <div key={shop.shop_id} className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.cardLeft}>
                <span className={styles.cardName}>{shop.name}</span>
                <StatusBadge
                  label={shop.is_active ? '활성' : '비활성'}
                  variant={shop.is_active ? 'success' : 'neutral'}
                />
              </div>
              <button
                className={styles.editBtn}
                onClick={() => {
                  setSelectedShop(shop)
                  setDetailModalOpen(true)
                }}
              >
                <MdSearch size={16} />
              </button>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>슬러그</span>
                <span className={styles.cardValue}>{shop.slug}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>플랜</span>
                <span className={styles.cardValue}>{shop.plan_name ?? '-'}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>대표자</span>
                <span className={styles.cardValue}>{shop.owner_name ?? '-'}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>사업자등록증</span>
                <span className={styles.cardValue}>{shop.business_cert_url ? '등록' : '미등록'}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>가입일</span>
                <span className={styles.cardValue}>{formatDate(shop.created_at)}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {!isMobile && (
        <ShopFilterPanel
          isOpen={filterModalOpen}
          onClose={() => setFilterModalOpen(false)}
          name={name}
          isActive={isActive}
          onFilterChange={handleFilterApply}
        />
      )}

      <ShopDetailModal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        shop={selectedShop}
        onSave={handleSave}
      />
    </div>
  )
}
