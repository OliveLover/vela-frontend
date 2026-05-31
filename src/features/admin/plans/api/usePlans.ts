import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../../api/queryKeys.ts'
import type { Plan, PlanInput } from '../types.ts'
import { createPlan, deletePlan, getPlans, updatePlan } from './plans.api.ts'

export function usePlans() {
  return useQuery({
    queryKey: qk.plans.all(),
    queryFn: getPlans,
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
