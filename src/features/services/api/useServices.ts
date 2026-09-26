import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import type { ApiError } from '../../../api/client.ts'
import { toast } from '../../../store/toastStore.ts'
import type { Service, ServiceInput } from '../types.ts'
import {
  createService,
  deleteService,
  getServices,
  updateService,
} from './services.api.ts'

export function useServices(userId: string) {
  return useQuery({
    queryKey: qk.services.all(userId),
    queryFn: () => getServices(userId),
    enabled: !!userId,
    placeholderData: keepPreviousData,
  })
}

export function useCreateService(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: ServiceInput) => createService(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.services.all(userId) })
      toast.success('서비스가 추가됐어요')
    },
    onError: () => toast.error('서비스 추가에 실패했어요'),
  })
}

export function useUpdateService(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Service> }) =>
      updateService(id, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.services.all(userId) })
      toast.success('저장됐어요')
    },
    onError: () => toast.error('저장에 실패했어요'),
  })
}

export function useDeleteService(userId: string) {
  const qc = useQueryClient()
  return useMutation<void, ApiError, string>({
    mutationFn: (id: string) => deleteService(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.services.all(userId) })
      toast.success('서비스가 삭제됐어요')
    },
    onError: (apiErr) => {
      toast.error(apiErr.message ?? '삭제에 실패했어요')
    },
  })
}
