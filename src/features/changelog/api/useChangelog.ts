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
  // 공지사항처럼 느긋해도 되는 정보라, 창 포커스마다 다시 불러오지 않고 새 탭/새로고침
  // 때 한 번만 조회함(2026-11-22, 사용자 요청) — 관리자가 직접 등록/수정/삭제하면 그
  // mutation의 invalidateQueries가 이 staleTime과 무관하게 즉시 새로 불러옴
  return useQuery({
    queryKey: qk.changelog.all(),
    queryFn: getChangelog,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })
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
