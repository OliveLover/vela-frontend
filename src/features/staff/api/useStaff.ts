import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import { toast } from '../../../store/toastStore.ts'
import type { CreateInviteRequest } from '../types.ts'
import {
  approveStaff,
  createInvite,
  getStaff,
  rejectStaff,
  removeStaff,
  updateStaffColor,
  updateStaffRole,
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

export function useApproveStaff(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (memberId: string) => approveStaff(memberId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.staff.all(userId) })
      toast.success('승인됐어요')
    },
    onError: () => toast.error('승인에 실패했어요'),
  })
}

export function useRejectStaff(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (memberId: string) => rejectStaff(memberId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.staff.all(userId) })
      toast.success('거절됐어요')
    },
    onError: () => toast.error('거절에 실패했어요'),
  })
}

export function useUpdateStaffRole(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) =>
      updateStaffRole(id, role),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.staff.all(userId) })
      toast.success('역할이 변경됐어요')
    },
    onError: () => toast.error('역할 변경에 실패했어요'),
  })
}

export function useUpdateStaffColor(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, color }: { id: string; color: string }) =>
      updateStaffColor(id, color),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.staff.all(userId) })
      toast.success('색상이 변경됐어요')
    },
    onError: () => toast.error('색상 변경에 실패했어요'),
  })
}

export function useRemoveStaff(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (memberId: string) => removeStaff(memberId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.staff.all(userId) })
      toast.success('퇴사 처리됐어요')
    },
    onError: () => toast.error('퇴사 처리에 실패했어요'),
  })
}
