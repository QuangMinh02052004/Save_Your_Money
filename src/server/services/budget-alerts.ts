import type { Context } from 'hono'
import type { Transaction } from '../../lib/schemas/transaction.js'
import type { AppEnv } from '../deps.js'

export type BudgetAlert = {
  budgetId: string
  categoryId: string | null
  month: string
  level: 80 | 100
  spent: number
  limit: number
}

/** Gọi sau mỗi lần ghi giao dịch. P5: tính lại ngưỡng ngân sách cho các tháng bị ảnh hưởng. */
export async function afterTransactionWrite(
  _c: Context<AppEnv>,
  _affected: Transaction[],
): Promise<BudgetAlert[]> {
  return []
}
