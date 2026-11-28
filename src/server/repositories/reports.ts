import { and, eq, sql } from 'drizzle-orm'
import type { MonthTotals } from '../../lib/schemas/report.js'
import type { Db } from '../db.js'
import { transactions } from '../schema.js'
import { inMonth } from '../sql.js'
import type { ReportRepo } from './types.js'

const sumBy = (type: 'income' | 'expense') =>
  sql<string>`coalesce(sum(${transactions.amount}) filter (where ${transactions.type} = ${type}), 0)`

export function createReportRepo(db: Db): ReportRepo {
  async function totals(userId: string, month: string, tz: string): Promise<MonthTotals & { count: number }> {
    const [row] = await db
      .select({ income: sumBy('income'), expense: sumBy('expense'), count: sql<string>`count(*)` })
      .from(transactions)
      .where(and(eq(transactions.userId, userId), inMonth(transactions.occurredAt, month, tz)))
    return { income: Number(row?.income ?? 0), expense: Number(row?.expense ?? 0), count: Number(row?.count ?? 0) }
  }

  return {
    totals,
  }
}
