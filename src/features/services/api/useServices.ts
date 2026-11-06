import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import type { ApiError } from '../../../api/client.ts'
import { toast } from '../../../store/toastStore.ts'
import type { Service, ServiceInput } from '../types.ts'
import {
  createService,
  deleteService,
  getServices,
  updateService,
} from './services.api.ts'

export function useServices(userId: string) {
  return useQuery({
    queryKey: qk.services.all(userId),
    queryFn: () => getServices(userId),
    enabled: !!userId,
    placeholderData: keepPreviousData,
  })
}

export function useCreateService(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: ServiceInput) => createService(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.services.all(userId) })
      toast.success('서비스가 추가됐어요')
    },
    onError: () => toast.error('서비스 추가에 실패했어요'),
  })
}

export function useUpdateService(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Service> }) =>
      updateService(id, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.services.all(userId) })
      // 서비스를 비활성화하면 연결된 회원권/구독 상품이 서버에서 연쇄적으로 비활성화될 수 있어서,
      // 해당 목록 캐시도 같이 무효화해서 화면이 바로 최신 상태로 보이게 함
      qc.invalidateQueries({ queryKey: qk.membershipPlans.all(userId) })
      qc.invalidateQueries({ queryKey: qk.subscriptionPlans.all(userId) })
      toast.success('저장됐어요')
    },
    onError: () => toast.error('저장에 실패했어요'),
  })
}

// 성공/실패 토스트는 호출부(단건이면 "삭제됐어요" 1번, 여러 건이면 요약 1번)에서 직접 띄움 —
// 안 그러면 여러 건 선택 삭제 시 똑같은 토스트가 건수만큼 쌓여서 화면을 뒤덮음
export function useDeleteService(userId: string) {
  const qc = useQueryClient()
  return useMutation<void, ApiError, string>({
    mutationFn: (id: string) => deleteService(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.services.all(userId) }),
  })
}
