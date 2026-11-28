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

const pad = (n: number) => String(n).padStart(2, '0')
const ymd = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`

/** Các kỳ cần có trên trục (để điền 0 cho kỳ không có giao dịch). Tính bằng UTC thuần → không lệch múi giờ. */
export function expectedPeriods(month: string, granularity: Granularity): string[] {
  const [y, m] = month.split('-').map(Number) as [number, number]
  if (granularity === 'month') {
    return Array.from({ length: 12 }, (_, i) => {
      const d = new Date(Date.UTC(y, m - 1 - (11 - i), 1))
      return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`
    })
  }
  const first = new Date(Date.UTC(y, m - 1, 1))
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate()
  if (granularity === 'day') {
    return Array.from({ length: daysInMonth }, (_, i) => ymd(new Date(Date.UTC(y, m - 1, i + 1))))
  }
  // tuần bắt đầu thứ Hai (giống date_trunc('week') của Postgres)
  const offset = (first.getUTCDay() + 6) % 7
  const last = Date.UTC(y, m - 1, daysInMonth)
  const out: string[] = []
  for (let t = Date.UTC(y, m - 1, 1 - offset); t <= last; t += 7 * 86_400_000) out.push(ymd(new Date(t)))
  return out
}

export function fillTrend(points: TrendPoint[], month: string, granularity: Granularity): TrendPoint[] {
  const map = new Map(points.map((p) => [p.period, p]))
  return expectedPeriods(month, granularity).map((period) => map.get(period) ?? { period, income: 0, expense: 0 })
}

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
