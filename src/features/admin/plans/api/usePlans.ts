import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../../api/queryKeys.ts'
import type { Plan, PlanInput } from '../types.ts'
import { createPlan, deletePlan, getPlans, updatePlan } from './plans.api.ts'

export function usePlans(page: number, size: number, name?: string, isActive?: boolean) {
  return useQuery({
    queryKey: qk.plans.list(page, size, name, isActive),
    queryFn: () => getPlans(page, size, name, isActive),
    placeholderData: keepPreviousData,
  })
}

export function useCreatePlan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: PlanInput) => createPlan(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.plans.all() }),
  })
}

export function useUpdatePlan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Plan> }) =>
      updatePlan(id, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.plans.all() }),
  })
}

export function useDeletePlan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deletePlan(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.plans.all() }),
  })
}
