import { create } from 'zustand'

export type ToastType = 'success' | 'error' | 'warning' | 'info'

export interface Toast {
  id: string
  message: string
  type: ToastType
  duration?: number // ms, default 3000
}

interface ToastStore {
  toasts: Toast[]
  addToast: (toast: Omit<Toast, 'id'>) => void
  removeToast: (id: string) => void
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  addToast: (toast) => {
    const id = crypto.randomUUID()
    set((state) => ({ toasts: [...state.toasts, { ...toast, id }] }))
    // duration 후 자동 제거
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }))
    }, toast.duration ?? 3000)
  },
  removeToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}))

// 편의 함수
export const toast = {
  success: (message: string) =>
    useToastStore.getState().addToast({ message, type: 'success' }),
  error: (message: string) =>
    useToastStore.getState().addToast({ message, type: 'error' }),
  warning: (message: string) =>
    useToastStore.getState().addToast({ message, type: 'warning' }),
  info: (message: string) =>
    useToastStore.getState().addToast({ message, type: 'info' }),
}
