import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/lib/api-client'
import { formatPercent } from '@/lib/format'
import type { Paginated } from '@/lib/schemas/common'
import type { PaymentMethod, Transaction, TransactionInput } from '@/lib/schemas/transaction'
import type { TxType } from '@/lib/schemas/common'

export type TxFilters = {
  month?: string | undefined
  type?: TxType | undefined
  categoryId?: string | undefined
  paymentMethod?: PaymentMethod | undefined
  q?: string | undefined
  limit?: number
}

export type BudgetAlert = {
  budgetId: string
  categoryId: string | null
  month: string
  level: 80 | 100
  spent: number
  limit: number
}

type WriteResponse = { transaction: Transaction; alerts: BudgetAlert[] }

export const txKeys = {
  all: ['transactions'] as const,
  list: (filters: TxFilters) => ['transactions', 'list', filters] as const,
}

export function useTransactions(filters: TxFilters) {
  return useInfiniteQuery({
    queryKey: txKeys.list(filters),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      api.get<Paginated<Transaction>>('/transactions', { query: { ...filters, cursor: pageParam } }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })
}

export function useRecentTransactions(limit = 5) {
  return useQuery({
    queryKey: [...txKeys.all, 'recent', limit],
    queryFn: () => api.get<Paginated<Transaction>>('/transactions', { query: { limit } }).then((r) => r.items),
  })
}

/** Mọi thay đổi giao dịch làm thay đổi số liệu tổng quan, ngân sách, báo cáo. */
function useInvalidateFinance() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: txKeys.all }),
      qc.invalidateQueries({ queryKey: ['reports'] }),
      qc.invalidateQueries({ queryKey: ['budgets'] }),
    ])
}

export function announceBudgetAlerts(alerts: BudgetAlert[], categoryName: (id: string | null) => string) {
  for (const a of alerts) {
    const name = categoryName(a.categoryId)
    const msg = `Ngân sách "${name}" đã dùng ${formatPercent(a.spent / a.limit, 0)}`
    if (a.level === 100) toast.error(msg, { description: 'Bạn đã vượt hạn mức tháng này.' })
    else toast.warning(msg, { description: 'Sắp chạm hạn mức tháng này.' })
  }
}

export function useSaveTransaction() {
  const invalidate = useInvalidateFinance()
  return useMutation({
    mutationFn: (args: { id?: string; input: TransactionInput }) =>
      args.id
        ? api.patch<WriteResponse>(`/transactions/${args.id}`, args.input)
        : api.post<WriteResponse>('/transactions', args.input),
    onSuccess: () => invalidate(),
  })
}

export function useDeleteTransaction() {
  const invalidate = useInvalidateFinance()
  return useMutation({
    mutationFn: (id: string) => api.delete<void>(`/transactions/${id}`),
    onSuccess: () => invalidate(),
  })
}
