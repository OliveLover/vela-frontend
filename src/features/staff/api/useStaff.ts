import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import type { StaffMember } from '../types.ts'
import {
  approveInvite,
  getPendingInvites,
  getStaff,
  rejectInvite,
  resignStaff,
  updateStaff,
} from './staff.api.ts'

export function useStaff(shopId: string) {
  return useQuery({
    queryKey: qk.staff.all(shopId),
    queryFn: () => getStaff(shopId),
    enabled: !!shopId,
  })
}

export function usePendingInvites(shopId: string) {
  return useQuery({
    queryKey: [...qk.staff.all(shopId), 'pending'],
    queryFn: () => getPendingInvites(shopId),
    enabled: !!shopId,
  })
}

export function useUpdateStaff(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<StaffMember> }) =>
      updateStaff(id, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.staff.all(shopId) }),
  })
}

export function useResignStaff(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => resignStaff(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.staff.all(shopId) }),
  })
}

export function useApproveInvite(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (inviteId: string) => approveInvite(inviteId),
    // 승인하면 스태프 목록 + 대기 목록 둘 다 바뀜
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.staff.all(shopId) }),
  })
}

export function useRejectInvite(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (inviteId: string) => rejectInvite(inviteId),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.staff.all(shopId) }),
  })
}
