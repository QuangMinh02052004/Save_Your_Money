import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { DepositCreateInput, Goal, GoalCreateInput, GoalDeposit } from '@/lib/schemas/goal'

export const goalKeys = {
  all: ['goals'] as const,
  deposits: (id: string) => ['goals', id, 'deposits'] as const,
}

export function useGoals() {
  return useQuery({
    queryKey: goalKeys.all,
    queryFn: () => api.get<{ items: Goal[] }>('/goals').then((r) => r.items),
  })
}

export function useGoalDeposits(goalId: string | null) {
  return useQuery({
    queryKey: goalKeys.deposits(goalId ?? ''),
    queryFn: () => api.get<{ items: GoalDeposit[] }>(`/goals/${goalId}/deposits`).then((r) => r.items),
    enabled: Boolean(goalId),
  })
}

function useInvalidateGoals() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: goalKeys.all })
}

export function useSaveGoal() {
  const invalidate = useInvalidateGoals()
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: GoalCreateInput }) =>
      id ? api.patch<Goal>(`/goals/${id}`, input) : api.post<Goal>('/goals', input),
    onSuccess: invalidate,
  })
}

export function useDeleteGoal() {
  const invalidate = useInvalidateGoals()
  return useMutation({ mutationFn: (id: string) => api.delete<void>(`/goals/${id}`), onSuccess: invalidate })
}

export function useAddDeposit() {
  const invalidate = useInvalidateGoals()
  return useMutation({
    mutationFn: ({ goalId, input }: { goalId: string; input: DepositCreateInput }) =>
      api.post<{ deposit: GoalDeposit; goal: Goal }>(`/goals/${goalId}/deposits`, input),
    onSuccess: invalidate,
  })
}

export function useDeleteDeposit() {
  const invalidate = useInvalidateGoals()
  return useMutation({
    mutationFn: ({ goalId, depositId }: { goalId: string; depositId: string }) =>
      api.delete<void>(`/goals/${goalId}/deposits/${depositId}`),
    onSuccess: invalidate,
  })
}
