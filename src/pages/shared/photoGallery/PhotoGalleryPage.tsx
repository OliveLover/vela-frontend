import { useEffect, useRef, useState } from 'react'
import { MdClose, MdKeyboardArrowDown, MdPhotoLibrary, MdSearch } from 'react-icons/md'
import AdminPageHeader from '../../../components/admin/AdminPageHeader.tsx'
import FilterPanel from '../../../components/admin/FilterPanel.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import Lightbox from '../../../components/ui/lightbox/Lightbox.tsx'
import { usePhotoGallery } from '../../../features/bookings/api/useBookingPhotos.ts'
import type { PhotoGalleryEntry } from '../../../features/bookings/types.ts'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import { getDefaultDateRange } from '../../../utils/dateRange.ts'
import { formatDateLong } from '../../../utils/format.ts'
import styles from './PhotoGalleryPage.module.css'

const PAGE_SIZE = 24

interface Tile {
  url: string
  typeLabel: '시술 전' | '시술 후'
  entry: PhotoGalleryEntry
  groupPhotoUrls: string[]
  indexInGroup: number
}

function buildTiles(entries: PhotoGalleryEntry[]): Tile[] {
  return entries.flatMap((entry) => {
    const ordered: { url: string; typeLabel: '시술 전' | '시술 후' }[] = [
      ...entry.before_photos.map((p) => ({ url: p.url, typeLabel: '시술 전' as const })),
      ...entry.after_photos.map((p) => ({ url: p.url, typeLabel: '시술 후' as const })),
    ]
    const groupPhotoUrls = ordered.map((p) => p.url)
    return ordered.map((p, i) => ({ ...p, entry, groupPhotoUrls, indexInGroup: i }))
  })
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })
}

export default function PhotoGalleryPage() {
  const { user } = useAuthStore()
  const shopId = (user ? getActiveShop(user)?.shop_id : undefined) ?? ''

  const { data: entries = [], isLoading } = usePhotoGallery(shopId)
  const isMobile = useIsMobile(1279)

  const [search, setSearch] = useState<string | undefined>()
  const [serviceName, setServiceName] = useState<string | undefined>()
  const [dateFrom, setDateFrom] = useState(() => getDefaultDateRange().from)
  const [dateTo, setDateTo] = useState(() => getDefaultDateRange().to)
  const [filterModalOpen, setFilterModalOpen] = useState(false)
  const [mobileSearchInput, setMobileSearchInput] = useState(search ?? '')
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const mobileFilterRef = useRef<HTMLDivElement>(null)
  const mobileDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [lightbox, setLightbox] = useState<{ photos: string[]; index: number } | null>(null)

  const defaultDateRange = getDefaultDateRange()
  const hasFilter = !!search || !!serviceName || dateFrom !== defaultDateRange.from || dateTo !== defaultDateRange.to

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
    }, 300)
  }

  // 필터가 바뀌면 더보기로 늘려둔 개수를 처음으로 되돌림
  const filterKey = `${search ?? ''}|${serviceName ?? ''}|${dateFrom}|${dateTo}`
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey)
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey)
    setVisibleCount(PAGE_SIZE)
  }

  const filtered = entries.filter((e) => {
    if (search && !e.customer_name.toLowerCase().includes(search.toLowerCase())) return false
    if (serviceName && !e.service_names.some((s) => s.toLowerCase().includes(serviceName.toLowerCase()))) return false
    if (dateFrom && e.date < dateFrom) return false
    if (dateTo && e.date > dateTo) return false
    return true
  })

  const tiles = buildTiles(filtered)
  const visibleTiles = tiles.slice(0, visibleCount)

  const resetFilter = () => {
    setSearch(undefined)
    setServiceName(undefined)
    const defaultRange = getDefaultDateRange()
    setDateFrom(defaultRange.from)
    setDateTo(defaultRange.to)
  }

  // 다른 목록 페이지들과 동일하게 Ctrl/Cmd+F로 필터 패널을 열고, Backspace로 필터 초기화
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement).isContentEditable
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        if (lightbox) return
        e.preventDefault()
        if (!isMobile) setFilterModalOpen(true)
        return
      }
      if (e.key === 'Backspace' && !filterModalOpen && !lightbox && !isTyping) {
        resetFilter()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [filterModalOpen, lightbox, isMobile])

  if (isLoading) {
    return (
      <div className={styles.pageLoader}>
        <Spinner />
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <AdminPageHeader
        title="시술 사진"
        subtitle={
          dateFrom && dateTo
            ? `${formatDateLong(dateFrom)} ~ ${formatDateLong(dateTo)}에 ${filtered.length}건의 방문 · 사진 ${tiles.length}장`
            : `${filtered.length}건의 방문 · 사진 ${tiles.length}장`
        }
        hasFilter={hasFilter}
        onFilterOpen={() => setFilterModalOpen(true)}
        onFilterReset={resetFilter}
      />

      {/* 모바일: 인라인 필터 — PC처럼 Ctrl/Cmd+F로 필터를 열 수 없으므로 항상 떠있어야 함 */}
      {isMobile && (
        <div ref={mobileFilterRef} className={styles.mobileFilter}>
          <div
            className={`${styles.mobileFilterPanel} ${mobileExpanded ? styles.mobileFilterPanelOpen : ''} ${hasFilter ? styles.mobileFilterPanelActive : ''}`}
          >
            <MdSearch size={18} className={styles.mobileFilterIcon} />
            <input
              className={styles.mobileFilterInput}
              placeholder="고객명으로 검색..."
              value={mobileSearchInput}
              onChange={(e) => handleMobileSearchChange(e.target.value)}
            />
            {hasFilter && (
              <button className={styles.mobileResetBtn} onClick={resetFilter}>
                <MdClose size={14} />
              </button>
            )}
            <span className={styles.mobileFilterDivider} />
            <button
              className={`${styles.mobileExpandToggle} ${
                !!serviceName || dateFrom !== defaultDateRange.from || dateTo !== defaultDateRange.to
                  ? styles.mobileExpandToggleActive : ''
              }`}
              onClick={() => setMobileExpanded((v) => !v)}
            >
              <MdKeyboardArrowDown
                size={20}
                className={`${styles.mobileExpandIcon} ${mobileExpanded ? styles.mobileExpandIconOpen : ''}`}
              />
            </button>
          </div>

          <div className={`${styles.mobileExpandSection} ${mobileExpanded ? styles.mobileExpandSectionOpen : ''}`}>
            <div className={styles.mobileExpandInner}>
              <div className={styles.mobileExpandRow}>
                <span className={styles.mobileExpandLabel}>서비스</span>
                <input
                  className={styles.mobileNameInput}
                  placeholder="서비스명으로 검색..."
                  value={serviceName ?? ''}
                  onChange={(e) => setServiceName(e.target.value.trim() || undefined)}
                />
              </div>
              <div className={styles.mobileExpandRow}>
                <span className={styles.mobileExpandLabel}>기간</span>
                <div className={styles.mobileDateRangeInputs}>
                  <input
                    type="date"
                    className={styles.mobileDateInput}
                    value={dateFrom}
                    max={dateTo || undefined}
                    onChange={(e) => setDateFrom(e.target.value)}
                  />
                  <input
                    type="date"
                    className={styles.mobileDateInput}
                    value={dateTo}
                    min={dateFrom || undefined}
                    onChange={(e) => setDateTo(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tiles.length === 0 ? (
        <div className={styles.empty}>
          <MdPhotoLibrary size={40} className={styles.emptyIcon} />
          <p>{entries.length === 0 ? '아직 등록된 시술 사진이 없어요' : '조건에 맞는 사진이 없어요'}</p>
        </div>
      ) : (
        <>
          <div className={styles.grid}>
            {visibleTiles.map((tile) => (
              <button
                key={`${tile.entry.group_id}-${tile.url}`}
                className={styles.tile}
                onClick={() => setLightbox({ photos: tile.groupPhotoUrls, index: tile.indexInGroup })}
              >
                {/* <img> 대신 배경이미지 div — iOS 사파리의 <img> 전용 길게 누르기 시스템
                    미리보기를 원천 차단하기 위함 */}
                <span className={styles.tileImg} style={{ backgroundImage: `url(${tile.url})` }} role="img" aria-label="" />
                <span className={`${styles.tileBadge} ${tile.typeLabel === '시술 후' ? styles.tileBadgeAfter : ''}`}>
                  {tile.typeLabel}
                </span>
                <div className={styles.tileCaption}>
                  <span className={styles.tileCustomer}>{tile.entry.customer_name}</span>
                  <span className={styles.tileMeta}>
                    {tile.entry.service_names.join(', ') || '서비스 없음'} · {formatDate(tile.entry.date)}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {visibleCount < tiles.length && (
            <button className={styles.loadMoreBtn} onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}>
              더 보기 ({tiles.length - visibleCount}장 남음)
            </button>
          )}
        </>
      )}

      <FilterPanel
        isOpen={filterModalOpen}
        onClose={() => setFilterModalOpen(false)}
        searchPlaceholder="고객명으로 검색..."
        searchValue={search}
        onSearchChange={setSearch}
        bubbles={[
          {
            label: '서비스',
            value: serviceName,
            type: 'text',
            textPlaceholder: '서비스명으로 검색...',
            onChange: (v) => setServiceName(v as string | undefined),
          },
          {
            label: '기간',
            value: dateFrom || dateTo ? 'x' : undefined,
            type: 'date-range',
            dateFrom,
            dateTo,
            onChange: () => {},
            onDateRangeChange: (from, to) => {
              setDateFrom(from)
              setDateTo(to)
            },
          },
        ]}
      />

      {lightbox && (
        <Lightbox photos={lightbox.photos} initialIndex={lightbox.index} onClose={() => setLightbox(null)} />
      )}
    </div>
  )
}
