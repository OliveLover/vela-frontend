import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import type { ApiError } from '../../../api/client.ts'
import { toast } from '../../../store/toastStore.ts'
import type { CreateStaffRequest, CreateStaffResult, StaffMember } from '../types.ts'
import {
  createStaff,
  deleteStaff,
  getBookableStaff,
  getStaff,
  resetStaffPassword,
  updateStaff,
} from './staff.api.ts'

export function useStaff(userId: string) {
  return useQuery({
    queryKey: qk.staff.all(userId),
    queryFn: getStaff,
    enabled: !!userId,
  })
}

// 예약 담당자 드롭다운용 — 사장님(OWNER)도 포함된 전체 목록
export function useBookableStaff(userId: string) {
  return useQuery({
    queryKey: qk.staff.bookable(userId),
    queryFn: getBookableStaff,
    enabled: !!userId,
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
    mutationFn: ({ id, name, role, phone, isActive }: { id: string; name: string; role: string; phone: string; isActive: boolean }) =>
      updateStaff(id, name, role, phone, isActive),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.staff.all(userId) })
      toast.success('직원 정보가 변경됐어요')
    },
    onError: () => toast.error('직원 정보 변경에 실패했어요'),
  })
}

export function useDeleteStaff(userId: string) {
  const qc = useQueryClient()
  return useMutation<void, ApiError, string>({
    mutationFn: (id: string) => deleteStaff(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.staff.all(userId) })
      toast.success('직원이 삭제됐어요')
    },
    onError: (apiErr) => {
      toast.error(apiErr.message ?? '삭제에 실패했어요')
    },
  })
}

export function useResetStaffPassword(userId: string) {
  const qc = useQueryClient()
  return useMutation<StaffMember, ApiError, string>({
    mutationFn: (id: string) => resetStaffPassword(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.staff.all(userId) })
      toast.success('비밀번호 재설정 메일을 보냈어요')
    },
    onError: (apiErr) => toast.error(apiErr.message ?? '메일 발송에 실패했어요'),
  })
}

