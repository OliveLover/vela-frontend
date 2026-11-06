import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import type { ApiError } from '../../../api/client.ts'
import { toast } from '../../../store/toastStore.ts'
import type { CreateConsultationInput, UpdateConsultationInput } from '../types.ts'
import { createConsultation, deleteConsultation, getConsultations, updateConsultation } from './consultations.api.ts'

function apiMsg(err: unknown, fallback: string): string {
  const e = err as ApiError | undefined
  return e?.message ? `${fallback}: ${e.message}` : fallback
}

export function useConsultations(shopId: string, from: string, to: string) {
  return useQuery({
    queryKey: qk.consultations.list(shopId, from, to),
    queryFn: () => getConsultations(shopId, from, to),
    enabled: !!shopId && !!from && !!to,
  })
}

// 캘린더에서 보고 있는 달의 옆 달(이전/다음)을 미리 캐시에 당겨놓기 위한 용도 — useBookings의
// prefetchBookings와 같은 목적
export function prefetchConsultations(qc: QueryClient, shopId: string, from: string, to: string) {
  return qc.prefetchQuery({
    queryKey: qk.consultations.list(shopId, from, to),
    queryFn: () => getConsultations(shopId, from, to),
  })
}

export function useCreateConsultation(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateConsultationInput) => createConsultation(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.consultations.all(shopId) })
      toast.success('상담이 추가됐어요')
    },
    onError: (err) => {
      console.error('[createConsultation]', err)
      toast.error(apiMsg(err, '상담 추가에 실패했어요'))
    },
  })
}

export function useUpdateConsultation(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, req }: { id: string; req: UpdateConsultationInput }) =>
      updateConsultation(id, req),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.consultations.all(shopId) })
      toast.success('상담이 수정됐어요')
    },
    onError: (err) => {
      console.error('[updateConsultation]', err)
      toast.error(apiMsg(err, '상담 수정에 실패했어요'))
    },
  })
}

export function useDeleteConsultation(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteConsultation(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.consultations.all(shopId) })
      toast.success('상담이 삭제됐어요')
    },
    onError: (err) => {
      console.error('[deleteConsultation]', err)
      toast.error(apiMsg(err, '상담 삭제에 실패했어요'))
    },
  })
}
