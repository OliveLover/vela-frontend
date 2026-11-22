import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import { deleteTutorial, getTutorialByRoute, listTutorials, upsertTutorial } from './tutorials.api.ts'
import type { TutorialInput } from '../types.ts'

export function useTutorial(routePath: string) {
  return useQuery({
    queryKey: qk.tutorials.byRoute(routePath),
    queryFn: () => getTutorialByRoute(routePath),
  })
}

export function useTutorials() {
  return useQuery({ queryKey: qk.tutorials.all(), queryFn: listTutorials })
}

export function useUpsertTutorial() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: TutorialInput) => upsertTutorial(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.tutorials.all() })
      queryClient.invalidateQueries({ queryKey: ['tutorials'] })
    },
  })
}

export function useDeleteTutorial() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteTutorial(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.tutorials.all() })
      queryClient.invalidateQueries({ queryKey: ['tutorials'] })
    },
  })
}
