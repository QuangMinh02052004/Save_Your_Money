import type { Context } from 'hono'
import {
  budgetStatus,
  evaluateBudgetAlerts,
  monthInTimeZone,
  type BudgetAlert,
  type BudgetAlertState,
  type BudgetWithUsage,
} from '../../lib/schemas/budget.js'
import type { Transaction } from '../../lib/schemas/transaction.js'
import type { AppEnv } from '../deps.js'

export type { BudgetAlert }

export const toBudgetWithUsage = ({ alerted80At: _a, alerted100At: _b, ...b }: BudgetAlertState): BudgetWithUsage => {
  const ratio = b.limitAmount > 0 ? b.spent / b.limitAmount : 0
  return { ...b, ratio, status: budgetStatus(ratio) }
}

/** Tính lại ngưỡng cho 1 tháng, lưu cờ, trả về cảnh báo mới (và gửi push nếu có). */
export async function recheckBudgets(c: Context<AppEnv>, month: string, tz?: string): Promise<BudgetAlert[]> {
  const repos = c.var.deps.repos()
  const userId = c.var.userId
  const timezone = tz ?? (await repos.settings.getTimezone(userId))
  const states = await repos.budgets.listWithUsage(userId, month, timezone)
  if (states.length === 0) return []
  const { alerts, updates } = evaluateBudgetAlerts(states)
  await repos.budgets.setAlertFlags(userId, updates)
  if (alerts.length > 0) await c.var.deps.notifier()?.budgetAlerts(c, alerts)
  return alerts
}

/** Gọi sau mỗi lần ghi giao dịch: tính lại các tháng bị ảnh hưởng (chỉ khi có giao dịch chi). */
export async function afterTransactionWrite(c: Context<AppEnv>, affected: Transaction[]): Promise<BudgetAlert[]> {
  if (!affected.some((t) => t.type === 'expense')) return []
  const tz = await c.var.deps.repos().settings.getTimezone(c.var.userId)
  const months = [...new Set(affected.map((t) => monthInTimeZone(t.occurredAt, tz)))]
  const results = await Promise.all(months.map((m) => recheckBudgets(c, m, tz)))
  return results.flat()
}
