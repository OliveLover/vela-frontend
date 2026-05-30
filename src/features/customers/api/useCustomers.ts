import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import type { Customer, CustomerInput } from '../types.ts'
import {
  createCustomer,
  deleteCustomer,
  getCustomers,
  updateCustomer,
} from './customers.api.ts'

export function useCustomers(shopId: string) {
  return useQuery({
    queryKey: qk.customers.all(shopId),
    queryFn: () => getCustomers(shopId),
    enabled: !!shopId,
  })
}

export function useCreateCustomer(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: CustomerInput) => createCustomer(input),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: qk.customers.all(shopId) }),
  })
}

export function useUpdateCustomer(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Customer> }) =>
      updateCustomer(id, patch),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: qk.customers.all(shopId) }),
  })
}

export function useDeleteCustomer(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteCustomer(id),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: qk.customers.all(shopId) }),
  })
}
