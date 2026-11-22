import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../../api/queryKeys.ts'
import type { AdminUserRole } from '../types.ts'
import { getUsers, updateUserRole, updateUserStatus } from './users.api.ts'

export function useUsers(page: number, size: number, search?: string, role?: string, isActive?: boolean) {
  return useQuery({
    queryKey: qk.users.list(page, size, search, role, isActive),
    queryFn: () => getUsers(page, size, search, role, isActive),
    placeholderData: keepPreviousData,
  })
}

export function useUpdateUserRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, role }: { id: string; role: AdminUserRole }) => updateUserRole(id, role),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.users.all() }),
  })
}

export function useUpdateUserStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      updateUserStatus(id, isActive),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.users.all() }),
  })
}
