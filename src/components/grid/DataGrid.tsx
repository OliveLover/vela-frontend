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

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(() => window.innerWidth >= 1280)
  useEffect(() => {
    const handler = () => setIsDesktop(window.innerWidth >= 1280)
    window.addEventListener('resize', handler)
    return () => window.removeEventListener('resize', handler)
  }, [])
  return isDesktop
}

const ROW_HEIGHT = 40
const HEADER_HEIGHT = 46
// 그리드 래퍼/헤더의 border(1px씩 겹겹이)로 실제 렌더 높이가 계산값보다 미세하게 커져서
// 마지막 행이 overflow:hidden에 잘리는 걸 막기 위한 보정값
const BORDER_BUFFER = 5

interface DataGridProps<T> {
  rowData: T[]
  columnDefs: ColDef<T>[]
  onRowSelected?: (rows: T[]) => void
  selectable?: boolean
  pagination?: boolean
  pageSize?: number
  fixedRows?: number
  isFetching?: boolean
}

export default function DataGrid<T>({
  rowData,
  columnDefs,
  onRowSelected,
  selectable = false,
  pagination = false,
  pageSize = 20,
  fixedRows,
  isFetching = false,
}: DataGridProps<T>) {
  const agTheme = useAgTheme()
  const isDesktop = useIsDesktop()

  if (!isDesktop) return null

  const effectiveFixedRows = fixedRows ?? (pagination ? pageSize : undefined)
  const fixedHeight = effectiveFixedRows
    ? effectiveFixedRows * ROW_HEIGHT + HEADER_HEIGHT + BORDER_BUFFER
    : undefined

  return (
    <div
      className={`${styles.gridWrap}${isFetching ? ` ${styles.gridWrapFetching}` : ''}`}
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
        rowSelection={
          selectable
            ? { mode: 'multiRow', enableClickSelection: false }
            : undefined
        }
        selectionColumnDef={selectable ? { pinned: 'left', width: 44 } : undefined}
        onRowSelected={
          onRowSelected
            ? (e) => onRowSelected(e.api.getSelectedRows())
            : undefined
        }
      />
    </div>
  )
}
