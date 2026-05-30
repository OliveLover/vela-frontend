import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import type { Service, ServiceInput } from '../types.ts'
import {
  createService,
  deleteService,
  getServices,
  updateService,
} from './services.api.ts'

export function useServices(shopId: string) {
  return useQuery({
    queryKey: qk.services.all(shopId),
    queryFn: () => getServices(shopId),
    enabled: !!shopId,
  })
}

export function useCreateService(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: ServiceInput) => createService(input),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: qk.services.all(shopId) }),
  })
}

export function useUpdateService(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Service> }) =>
      updateService(id, patch),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: qk.services.all(shopId) }),
  })
}

export function useDeleteService(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteService(id),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: qk.services.all(shopId) }),
  })
}
