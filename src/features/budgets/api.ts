import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { BudgetAlert, BudgetCreateInput, BudgetWithUsage } from '@/lib/schemas/budget'

export const budgetKeys = { month: (month: string) => ['budgets', month] as const }

export function useBudgets(month: string) {
  return useQuery({
    queryKey: budgetKeys.month(month),
    queryFn: () => api.get<{ items: BudgetWithUsage[] }>('/budgets', { query: { month } }).then((r) => r.items),
    placeholderData: keepPreviousData,
  })
}

function useInvalidateBudgets() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ['budgets'] })
}

export function useCreateBudget() {
  const invalidate = useInvalidateBudgets()
  return useMutation({
    mutationFn: (input: BudgetCreateInput) => api.post<{ id: string; alerts: BudgetAlert[] }>('/budgets', input),
    onSuccess: invalidate,
  })
}

export function useUpdateBudget() {
  const invalidate = useInvalidateBudgets()
  return useMutation({
    mutationFn: ({ id, limitAmount }: { id: string; limitAmount: number }) =>
      api.patch<{ id: string; alerts: BudgetAlert[] }>(`/budgets/${id}`, { limitAmount }),
    onSuccess: invalidate,
  })
}

export function useDeleteBudget() {
  const invalidate = useInvalidateBudgets()
  return useMutation({
    mutationFn: (id: string) => api.delete<void>(`/budgets/${id}`),
    onSuccess: invalidate,
  })
}

export function useCopyBudgets() {
  const invalidate = useInvalidateBudgets()
  return useMutation({
    mutationFn: (args: { from: string; to: string }) =>
      api.post<{ copied: number; alerts: BudgetAlert[] }>('/budgets/copy', args),
    onSuccess: invalidate,
  })
}
