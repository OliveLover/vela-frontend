import { create } from 'zustand'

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
}

export const useUIStore = create<UIStore>((set) => ({
  sidebarOpen: true,
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),

  pinnedTabs: [],
  pinTab: (tab) =>
    set((state) => {
      if (state.pinnedTabs.length >= 5) return state // 최대 5개
      if (state.pinnedTabs.some((t) => t.path === tab.path)) return state // 중복 방지
      return { pinnedTabs: [...state.pinnedTabs, tab] }
    }),
  unpinTab: (path) =>
    set((state) => ({
      pinnedTabs: state.pinnedTabs.filter((t) => t.path !== path),
    })),
}))
