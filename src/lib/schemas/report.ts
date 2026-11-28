import { z } from 'zod'
import { monthSchema, txTypeSchema } from './common.js'

export const monthQuerySchema = z.object({ month: monthSchema })

export const trendQuerySchema = z.object({
  month: monthSchema,
  granularity: z.enum(['day', 'week', 'month']).default('day'),
})
export type Granularity = z.infer<typeof trendQuerySchema>['granularity']

export const byCategoryQuerySchema = z.object({
  month: monthSchema,
  type: txTypeSchema.default('expense'),
})

export type MonthTotals = { income: number; expense: number }

export type MonthSummary = MonthTotals & {
  month: string
  balance: number
  /** (thu - chi) / thu; null khi không có thu nhập */
  savingRate: number | null
  previous: MonthTotals
  transactionCount: number
}

export type CategoryTotal = { categoryId: string; total: number; count: number }

export type TrendPoint = { period: string; income: number; expense: number }

export function computeSummary(month: string, cur: MonthTotals & { count: number }, prev: MonthTotals): MonthSummary {
  const balance = cur.income - cur.expense
  return {
    month,
    income: cur.income,
    expense: cur.expense,
    balance,
    savingRate: cur.income > 0 ? balance / cur.income : null,
    previous: prev,
    transactionCount: cur.count,
  }
}
