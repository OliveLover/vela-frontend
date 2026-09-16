import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import type { ApiError } from '../../../api/client.ts'
import { toast } from '../../../store/toastStore.ts'
import type { CreateInviteRequest, CreateStaffRequest, CreateStaffResult } from '../types.ts'
import {
  createInvite,
  createStaff,
  getStaff,
  updateStaff,
} from './staff.api.ts'

export function useStaff(userId: string) {
  return useQuery({
    queryKey: qk.staff.all(userId),
    queryFn: getStaff,
    enabled: !!userId,
  })
}

export function useCreateInvite() {
  return useMutation({
    mutationFn: (req: CreateInviteRequest) => createInvite(req),
    onError: () => toast.error('초대 링크 생성에 실패했어요'),
  })
}

export function useCreateStaff(userId: string) {
  const qc = useQueryClient()
  return useMutation<CreateStaffResult, ApiError, CreateStaffRequest>({
    mutationFn: (req: CreateStaffRequest) => createStaff(req),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.staff.all(userId) })
      toast.success('직원 계정이 생성됐어요')
    },
    onError: (err) => {
      const apiErr = err as ApiError
      toast.error(apiErr.message ?? '직원 계정 생성에 실패했어요')
    },
  })
}

export function useUpdateStaff(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, role, phone, isActive }: { id: string; role: string; phone: string; isActive: boolean }) =>
      updateStaff(id, role, phone, isActive),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.staff.all(userId) })
      toast.success('직원 정보가 변경됐어요')
    },
    onError: () => toast.error('직원 정보 변경에 실패했어요'),
  })
}
