import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { CategoryTotal, Granularity, MonthSummary, TrendPoint } from '@/lib/schemas/report'
import type { TxType } from '@/lib/schemas/common'

export const reportKeys = {
  summary: (month: string) => ['reports', 'summary', month] as const,
  byCategory: (month: string, type: TxType) => ['reports', 'by-category', month, type] as const,
  trend: (month: string, g: Granularity) => ['reports', 'trend', month, g] as const,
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
