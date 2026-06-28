import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '../../../api/client.ts'
import { qk } from '../../../api/queryKeys.ts'
import { toast } from '../../../store/toastStore.ts'
import type { StaffVacationItem } from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

async function fetchStaffVacations(): Promise<StaffVacationItem[]> {
  const { data } = await apiClient.get<ApiResponse<StaffVacationItem[]>>('/shop/staff-vacations')
  return data.data ?? []
}

async function upsertStaffVacation(req: { staff_id: string; date: string; reason: string }): Promise<StaffVacationItem> {
  const { data } = await apiClient.post<ApiResponse<StaffVacationItem>>('/shop/staff-vacations', req)
  return data.data
}

async function deleteStaffVacation(staffId: string, date: string): Promise<void> {
  await apiClient.delete(`/shop/staff-vacations/${staffId}/${date}`)
}

export function useStaffVacations(userId: string) {
  return useQuery({
    queryKey: qk.staffVacations.all(userId),
    queryFn: fetchStaffVacations,
    enabled: !!userId,
  })
}

export function useUpsertStaffVacation(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (req: { staff_id: string; date: string; reason: string }) =>
      upsertStaffVacation(req),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.staffVacations.all(userId) })
      toast.success('직원 휴무일이 저장됐어요')
    },
    onError: () => toast.error('직원 휴무일 저장에 실패했어요'),
  })
}

export function useDeleteStaffVacation(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ staffId, date }: { staffId: string; date: string }) =>
      deleteStaffVacation(staffId, date),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.staffVacations.all(userId) })
      toast.success('직원 휴무일이 삭제됐어요')
    },
    onError: () => toast.error('직원 휴무일 삭제에 실패했어요'),
  })
}
