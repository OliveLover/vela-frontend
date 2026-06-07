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

interface DataGridProps<T> {
  rowData: T[]
  columnDefs: ColDef<T>[]
  onRowSelected?: (rows: T[]) => void
  selectable?: boolean
}

export default function DataGrid<T>({
  rowData,
  columnDefs,
  onRowSelected,
  selectable = false,
}: DataGridProps<T>) {
  const agTheme = useAgTheme()
  const isDesktop = useIsDesktop()

  // 모바일에선 렌더 자체를 안 함 → 그리드 폭 0 경고 방지
  if (!isDesktop) return null

  return (
    <div className={styles.gridWrap}>
      <AgGridReact<T>
        rowData={rowData}
        columnDefs={columnDefs}
        theme={agTheme}
        domLayout="autoHeight"
        defaultColDef={{ cellStyle: { display: 'flex', alignItems: 'center' } }}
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
