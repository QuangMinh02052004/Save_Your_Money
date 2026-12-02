import { and, desc, eq, sql } from 'drizzle-orm'
import type { Granularity, MonthTotals, TrendPoint } from '../../lib/schemas/report.js'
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

    async byCategory(userId, month, tz, type) {
      const total = sql<string>`sum(${transactions.amount})`
      const rows = await db
        .select({ categoryId: transactions.categoryId, total, count: sql<string>`count(*)` })
        .from(transactions)
        .where(
          and(
            eq(transactions.userId, userId),
            eq(transactions.type, type),
            inMonth(transactions.occurredAt, month, tz),
          ),
        )
        .groupBy(transactions.categoryId)
        .orderBy(desc(total))
      return rows.map((r) => ({ categoryId: r.categoryId, total: Number(r.total), count: Number(r.count) }))
    },

    async balanceTotals(userId, month, tz) {
      const signed = sql`case when ${transactions.type} = 'income' then ${transactions.amount} else -${transactions.amount} end`
      const monthStart = sql`(${`${month}-01`}::timestamp at time zone ${tz})`
      // khớp walletOf(): 'cash' = trong bóp, 'pocket' = trong túi, còn lại = tài khoản
      const [[net], days] = await Promise.all([
        db
          .select({
            all: sql<string>`coalesce(sum(${signed}), 0)`,
            cash: sql<string>`coalesce(sum(${signed}) filter (where ${transactions.paymentMethod} = 'cash'), 0)`,
            pocket: sql<string>`coalesce(sum(${signed}) filter (where ${transactions.paymentMethod} = 'pocket'), 0)`,
            before: sql<string>`coalesce(sum(${signed}) filter (where ${transactions.occurredAt} < ${monthStart}), 0)`,
          })
          .from(transactions)
          .where(eq(transactions.userId, userId)),
        db
          .select({
            day: sql<string>`to_char(${transactions.occurredAt} at time zone ${tz}, 'YYYY-MM-DD')`,
            income: sumBy('income'),
            expense: sumBy('expense'),
          })
          .from(transactions)
          .where(and(eq(transactions.userId, userId), inMonth(transactions.occurredAt, month, tz)))
          .groupBy(sql`1`)
          .orderBy(sql`1`),
      ])
      return {
        netAll: Number(net?.all ?? 0),
        netCash: Number(net?.cash ?? 0),
        netPocket: Number(net?.pocket ?? 0),
        netBeforeMonth: Number(net?.before ?? 0),
        days: days.map((d) => ({ day: d.day, income: Number(d.income), expense: Number(d.expense) })),
      }
    },

    async trend(userId, month, tz, granularity: Granularity) {
      const local = sql`(${transactions.occurredAt} at time zone ${tz})`
      const period =
        granularity === 'day'
          ? sql<string>`to_char(${local}, 'YYYY-MM-DD')`
          : granularity === 'week'
            ? sql<string>`to_char(date_trunc('week', ${local}), 'YYYY-MM-DD')`
            : sql<string>`to_char(${local}, 'YYYY-MM')`

      // 'month' = 12 tháng tính tới tháng đang xem
      const range =
        granularity === 'month'
          ? sql`(${transactions.occurredAt} >= ((${`${month}-01`}::timestamp - interval '11 months') at time zone ${tz})
               and ${transactions.occurredAt} < ((${`${month}-01`}::timestamp + interval '1 month') at time zone ${tz}))`
          : inMonth(transactions.occurredAt, month, tz)

      const rows = await db
        .select({ period, income: sumBy('income'), expense: sumBy('expense') })
        .from(transactions)
        .where(and(eq(transactions.userId, userId), range))
        .groupBy(sql`1`)
        .orderBy(sql`1`)
      return rows.map((r): TrendPoint => ({ period: r.period, income: Number(r.income), expense: Number(r.expense) }))
    },
  }
}
