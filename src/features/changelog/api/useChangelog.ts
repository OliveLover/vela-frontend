import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import {
  createChangelogEntry,
  deleteChangelogEntry,
  getChangelog,
  markChangelogSeen,
  updateChangelogEntry,
} from './changelog.api.ts'
import type { ChangelogEntryInput } from '../types.ts'

export function useChangelog() {
  return useQuery({ queryKey: qk.changelog.all(), queryFn: getChangelog })
}

export function useMarkChangelogSeen() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: markChangelogSeen,
    // lastSeenChangelogAt이 /users/me에 있어서, 뱃지를 다시 계산하려면 그 캐시도 갈아줘야 함
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.me() }),
  })
}

export function useCreateChangelogEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: ChangelogEntryInput) => createChangelogEntry(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.changelog.all() }),
  })
}

export function useUpdateChangelogEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: ChangelogEntryInput }) => updateChangelogEntry(id, patch),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.changelog.all() }),
  })
}

export function useDeleteChangelogEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteChangelogEntry(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.changelog.all() }),
  })
}
