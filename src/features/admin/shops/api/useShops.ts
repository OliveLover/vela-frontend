import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../../api/queryKeys.ts'
import type { Shop } from '../types.ts'
import { deleteShop, getShopStaff, getShops, updateShop } from './shops.api.ts'

export function useShops(page = 0, size = 16, name?: string, isActive?: boolean) {
  return useQuery({
    queryKey: qk.shops.list(page, size, name, isActive),
    queryFn: () =>
      getShops({
        page,
        size,
        name,
        is_active: isActive === undefined ? undefined : String(isActive),
      }),
    placeholderData: keepPreviousData,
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

export function useShopStaff(shopId: string | undefined) {
  return useQuery({
    queryKey: qk.shops.staff(shopId ?? ''),
    queryFn: () => getShopStaff(shopId!),
    enabled: !!shopId,
  })
}
