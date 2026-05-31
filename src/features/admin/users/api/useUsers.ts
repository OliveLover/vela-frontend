import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../../api/queryKeys.ts'
import type { User, UserInput } from '../types.ts'
import { createUser, deleteUser, getUsers, updateUser } from './users.api.ts'

export function useUsers() {
  return useQuery({
    queryKey: qk.users.all(),
    queryFn: getUsers,
  })
}

export function useCreateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: UserInput) => createUser(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.users.all() }),
  })
}

export function useUpdateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<User> }) =>
      updateUser(id, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.users.all() }),
  })
}

export function useDeleteUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteUser(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.users.all() }),
  })
}
