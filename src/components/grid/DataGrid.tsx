import {
  AllCommunityModule,
  ModuleRegistry,
  type ColDef,
} from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import { useEffect, useState } from 'react'
import { useAgTheme } from '../../utils/agTheme.ts'
import styles from './DataGrid.module.css'

ModuleRegistry.registerModules([AllCommunityModule])

// PC 폭(1280px 이상)인지 감지
function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(() => window.innerWidth >= 1280)
  useEffect(() => {
    const handler = () => setIsDesktop(window.innerWidth >= 1280)
    window.addEventListener('resize', handler)
    return () => window.removeEventListener('resize', handler)
  }, [])
  return isDesktop
}

// themeQuartz 기본값
const ROW_HEIGHT = 42
const HEADER_HEIGHT = 48

interface DataGridProps<T> {
  rowData: T[]
  columnDefs: ColDef<T>[]
  onRowSelected?: (rows: T[]) => void
  selectable?: boolean
  pagination?: boolean
  pageSize?: number
  fixedRows?: number  // 서버사이드 페이지네이션 시 고정 높이용
}

export default function DataGrid<T>({
  rowData,
  columnDefs,
  onRowSelected,
  selectable = false,
  pagination = false,
  pageSize = 20,
  fixedRows,
}: DataGridProps<T>) {
  const agTheme = useAgTheme()
  const isDesktop = useIsDesktop()

  // 모바일에선 렌더 자체를 안 함 → 그리드 폭 0 경고 방지
  if (!isDesktop) return null

  const effectiveFixedRows = fixedRows ?? (pagination ? pageSize : undefined)
  const fixedHeight = effectiveFixedRows ? effectiveFixedRows * ROW_HEIGHT + HEADER_HEIGHT : undefined

  return (
    <div
      className={styles.gridWrap}
      style={fixedHeight ? { height: fixedHeight } : undefined}
    >
      <AgGridReact<T>
        rowData={rowData}
        columnDefs={columnDefs}
        theme={agTheme}
        domLayout={fixedHeight ? 'normal' : 'autoHeight'}
        rowHeight={ROW_HEIGHT}
        headerHeight={HEADER_HEIGHT}
        defaultColDef={{ cellStyle: { display: 'flex', alignItems: 'center' } }}
        pagination={pagination}
        paginationPageSize={pageSize}
        paginationPageSizeSelector={[10, 20, 50, 100]}
        onGridReady={(e) => e.api.sizeColumnsToFit()}
        onGridSizeChanged={(e) => e.api.sizeColumnsToFit()}
        rowSelection={
          selectable
            ? { mode: 'multiRow', enableClickSelection: false }
            : undefined
        }
        onRowSelected={
          onRowSelected
            ? (e) => onRowSelected(e.api.getSelectedRows())
            : undefined
        }
      />
    </div>
  )
}
