import { create } from 'zustand'
import type { ShopActivity } from '../features/notifications/types.ts'

const MAX_ACTIVITIES = 30

interface NotificationStore {
  activities: ShopActivity[]
  unseenCount: number
  setInitial: (activities: ShopActivity[]) => void
  addActivity: (activity: ShopActivity) => void
  markAllSeen: () => void
}

export const useNotificationStore = create<NotificationStore>((set) => ({
  activities: [],
  unseenCount: 0,
  setInitial: (activities) => set({ activities }),
  addActivity: (activity) =>
    set((state) => ({
      activities: [activity, ...state.activities].slice(0, MAX_ACTIVITIES),
      unseenCount: state.unseenCount + 1,
    })),
  markAllSeen: () => set({ unseenCount: 0 }),
}))
