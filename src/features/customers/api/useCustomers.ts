import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import { toast } from '../../../store/toastStore.ts'
import type { Customer, CustomerInput } from '../types.ts'
import {
  createCustomer,
  deleteCustomer,
  getCustomers,
  updateCustomer,
} from './customers.api.ts'

export function useCustomers(shopId: string, search?: string, isBlacklisted?: boolean) {
  return useQuery({
    queryKey: qk.customers.list(shopId, search, isBlacklisted),
    queryFn: () => getCustomers(shopId, search, isBlacklisted),
    enabled: !!shopId,
    placeholderData: keepPreviousData,
  })
}

export function useCreateCustomer(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: CustomerInput) => createCustomer(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.customers.all(shopId) })
      toast.success('고객이 추가됐어요')
    },
    onError: () => toast.error('고객 추가에 실패했어요'),
  })
}

export function useUpdateCustomer(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Customer> }) =>
      updateCustomer(id, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.customers.all(shopId) })
      toast.success('저장됐어요')
    },
    onError: () => toast.error('저장에 실패했어요'),
  })
}

export function useDeleteCustomer(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteCustomer(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.customers.all(shopId) })
      toast.success('고객이 삭제됐어요')
    },
    onError: () => toast.error('삭제에 실패했어요'),
  })
}
