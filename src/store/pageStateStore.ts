import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface PageStateStore {
  states: Record<string, unknown>
  save: (path: string, state: unknown) => void
}

const usePageStateStore = create<PageStateStore>()(
  persist(
    (set) => ({
      states: {},
      save: (path, state) =>
        set((s) => ({ states: { ...s.states, [path]: state } })),
    }),
    { name: 'vela-page-states' }
  )
)

export function getPageState<T>(path: string): T | undefined {
  return usePageStateStore.getState().states[path] as T | undefined
}

export function savePageState(path: string, state: unknown): void {
  usePageStateStore.getState().save(path, state)
}
