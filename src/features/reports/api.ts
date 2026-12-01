import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { BalanceReport } from '@/lib/schemas/balance'
import type { Settings } from '@/lib/schemas/settings'
import type { CategoryTotal, Granularity, MonthSummary, TrendPoint } from '@/lib/schemas/report'
import type { TxType } from '@/lib/schemas/common'

export const reportKeys = {
  summary: (month: string) => ['reports', 'summary', month] as const,
  byCategory: (month: string, type: TxType) => ['reports', 'by-category', month, type] as const,
  trend: (month: string, g: Granularity) => ['reports', 'trend', month, g] as const,
  balance: (month: string) => ['reports', 'balance', month] as const,
}

/** Số tiền hiện có + tiền đầu/cuối từng ngày của tháng. */
export function useBalance(month: string) {
  return useQuery({
    queryKey: reportKeys.balance(month),
    queryFn: () => api.get<BalanceReport>('/reports/balance', { query: { month } }),
    placeholderData: keepPreviousData,
  })
}

/** "Tôi đang có X" */
export function useSetBalance() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (current: number) => api.put<Settings>('/settings/balance', { current }),
    onSuccess: (s) => {
      qc.setQueryData(['settings'], s)
      return qc.invalidateQueries({ queryKey: ['reports', 'balance'] })
    },
  })
}

export function useMonthSummary(month: string) {
  return useQuery({
    queryKey: reportKeys.summary(month),
    queryFn: () => api.get<MonthSummary>('/reports/summary', { query: { month } }),
    placeholderData: keepPreviousData,
  })
}

export function useCategoryTotals(month: string, type: TxType) {
  return useQuery({
    queryKey: reportKeys.byCategory(month, type),
    queryFn: () =>
      api.get<{ items: CategoryTotal[] }>('/reports/by-category', { query: { month, type } }).then((r) => r.items),
    placeholderData: keepPreviousData,
  })
}

export function useTrend(month: string, granularity: Granularity) {
  return useQuery({
    queryKey: reportKeys.trend(month, granularity),
    queryFn: () =>
      api.get<{ items: TrendPoint[] }>('/reports/trend', { query: { month, granularity } }).then((r) => r.items),
    placeholderData: keepPreviousData,
  })
}
