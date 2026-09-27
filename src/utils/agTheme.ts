import { colorSchemeDark, themeQuartz } from 'ag-grid-community'
import { useThemeStore } from '../../src/store/themeStore'

export function useAgTheme() {
  const { theme } = useThemeStore()

  return theme === 'dark'
    ? themeQuartz.withPart(colorSchemeDark).withParams({
        backgroundColor: '#0f172a',
        foregroundColor: '#f1f5f9',
        headerBackgroundColor: '#1e293b',
        headerTextColor: '#94a3b8',
        borderColor: '#334155',
        rowHoverColor: '#1e293b',
        oddRowBackgroundColor: '#0f172a',
        pinnedColumnBorder: 'none',
        rangeSelectionBorderColor: 'transparent',
      })
    : themeQuartz.withParams({
        backgroundColor: '#ffffff',
        foregroundColor: '#111827',
        headerBackgroundColor: '#f3f4f6',
        headerTextColor: '#6b7280',
        borderColor: '#e5e7eb',
        rowHoverColor: '#f9fafb',
        oddRowBackgroundColor: '#ffffff',
        pinnedColumnBorder: 'none',
        rangeSelectionBorderColor: 'transparent',
      })
}
