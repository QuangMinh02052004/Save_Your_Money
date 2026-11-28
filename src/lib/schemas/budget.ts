import { z } from 'zod'
import { amountSchema, monthSchema } from './common.js'

export const budgetCreateSchema = z.object({
  /** null = ngân sách tổng chi tiêu của tháng */
  categoryId: z.uuid('Danh mục không hợp lệ').nullable(),
  month: monthSchema,
  limitAmount: amountSchema,
})
export type BudgetCreateInput = z.infer<typeof budgetCreateSchema>

export const budgetUpdateSchema = z.object({ limitAmount: amountSchema })

export const budgetCopySchema = z
  .object({ from: monthSchema, to: monthSchema })
  .refine((v) => v.from !== v.to, 'Tháng nguồn và đích phải khác nhau')

export type BudgetStatus = 'ok' | 'warning' | 'exceeded'

export type BudgetWithUsage = {
  id: string
  categoryId: string | null
  month: string
  limitAmount: number
  spent: number
  ratio: number
  status: BudgetStatus
}

export const WARNING_RATIO = 0.8

export function budgetStatus(ratio: number): BudgetStatus {
  if (ratio >= 1) return 'exceeded'
  if (ratio >= WARNING_RATIO) return 'warning'
  return 'ok'
}

export type BudgetAlert = {
  budgetId: string
  categoryId: string | null
  month: string
  level: 80 | 100
  spent: number
  limit: number
}

export type BudgetAlertState = {
  id: string
  categoryId: string | null
  month: string
  limitAmount: number
  spent: number
  alerted80At: Date | null
  alerted100At: Date | null
}

export type AlertFlagUpdate = { id: string; alerted80At: Date | null; alerted100At: Date | null }

/**
 * Quyết định cảnh báo nào mới phát sinh và cờ nào cần cập nhật.
 * - Mỗi ngưỡng chỉ cảnh báo 1 lần cho tới khi chi tiêu giảm xuống dưới ngưỡng (xoá giao dịch,
 *   tăng hạn mức) → khi đó cờ được xoá để có thể cảnh báo lại.
 * - Vượt thẳng 100% thì chỉ báo mức 100 (không báo thêm 80).
 */
export function evaluateBudgetAlerts(
  budgets: BudgetAlertState[],
  now = new Date(),
): { alerts: BudgetAlert[]; updates: AlertFlagUpdate[] } {
  const alerts: BudgetAlert[] = []
  const updates: AlertFlagUpdate[] = []

  for (const b of budgets) {
    const ratio = b.limitAmount > 0 ? b.spent / b.limitAmount : 0
    const want80 = ratio >= WARNING_RATIO
    const want100 = ratio >= 1
    let a80 = b.alerted80At
    let a100 = b.alerted100At
    let level: 80 | 100 | null = null

    if (want100 && !a100) {
      a100 = now
      a80 ??= now
      level = 100
    } else if (want80 && !a80) {
      a80 = now
      level = 80
    }
    if (!want100) a100 = null
    if (!want80) a80 = null

    if (level) {
      alerts.push({ budgetId: b.id, categoryId: b.categoryId, month: b.month, level, spent: b.spent, limit: b.limitAmount })
    }
    if (a80 !== b.alerted80At || a100 !== b.alerted100At) {
      updates.push({ id: b.id, alerted80At: a80, alerted100At: a100 })
    }
  }
  return { alerts, updates }
}

/** 'YYYY-MM' của một thời điểm theo múi giờ IANA */
export function monthInTimeZone(iso: string | Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit' }).formatToParts(
    new Date(iso),
  )
  const y = parts.find((p) => p.type === 'year')?.value
  const m = parts.find((p) => p.type === 'month')?.value
  return `${y}-${m}`
}
