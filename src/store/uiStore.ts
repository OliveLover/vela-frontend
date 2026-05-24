import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface PinnedTab {
  path: string
  label: string
}

interface UIStore {
  sidebarOpen: boolean
  toggleSidebar: () => void
  setSidebarOpen: (open: boolean) => void
  pinnedTabs: PinnedTab[]
  pinTab: (tab: PinnedTab) => void
  unpinTab: (path: string) => void
  clearPinnedTabs: () => void // ← 추가
}

export const useUIStore = create<UIStore>()(
  persist(
    (set) => ({
      sidebarOpen: true,
      toggleSidebar: () =>
        set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),

      pinnedTabs: [],
      pinTab: (tab) =>
        set((state) => {
          if (state.pinnedTabs.length >= 5) return state
          if (state.pinnedTabs.some((t) => t.path === tab.path)) return state
          return { pinnedTabs: [...state.pinnedTabs, tab] }
        }),
      unpinTab: (path) =>
        set((state) => ({
          pinnedTabs: state.pinnedTabs.filter((t) => t.path !== path),
        })),
      clearPinnedTabs: () => set({ pinnedTabs: [] }), // ← 추가
    }),
    {
      name: 'vela-ui',
      partialize: (state) => ({ pinnedTabs: state.pinnedTabs }),
    }
  )
)
