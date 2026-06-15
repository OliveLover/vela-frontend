import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import { toast } from '../../../store/toastStore.ts'
import { getPaymentHistories, settlePayment } from './customerPayments.api.ts'

export function useCustomerPayments(customerId: string | undefined) {
  return useQuery({
    queryKey: qk.customers.payments(customerId ?? ''),
    queryFn: () => getPaymentHistories(customerId!),
    enabled: !!customerId,
  })
}

export function useSettlePayment(customerId: string | undefined, shopId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ paymentId, amount }: { paymentId: string; amount: number }) =>
      settlePayment(paymentId, amount),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.customers.payments(customerId ?? '') })
      if (shopId) qc.invalidateQueries({ queryKey: qk.customers.all(shopId) })
      toast.success('미수금이 처리됐어요')
    },
    onError: () => toast.error('미수금 처리에 실패했어요'),
  })
}
