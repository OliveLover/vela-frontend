import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../../api/queryKeys.ts'
import type { Shop } from '../types.ts'
import { deleteShop, getShops, updateShop } from './shops.api.ts'

export function useShops() {
  return useQuery({
    queryKey: qk.shops.all(),
    queryFn: getShops,
  })
}

export function useUpdateShop() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Shop> }) =>
      updateShop(id, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.shops.all() }),
  })
}

export function useDeleteShop() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteShop(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.shops.all() }),
  })
}
