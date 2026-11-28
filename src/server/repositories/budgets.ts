import { and, eq, sql } from 'drizzle-orm'
import type { BudgetAlertState } from '../../lib/schemas/budget.js'
import type { Db } from '../db.js'
import { budgets } from '../schema.js'
import { inMonth } from '../sql.js'
import type { BudgetRepo } from './types.js'

type UsageRow = {
  id: string
  category_id: string | null
  month: string
  limit_amount: string
  spent: string
  alerted_80_at: string | null
  alerted_100_at: string | null
}

const toDate = (v: string | Date | null) => (v ? new Date(v) : null)

export function createBudgetRepo(db: Db): BudgetRepo {
  return {
    async listWithUsage(userId, month, tz) {
      // spent: tổng chi của danh mục (hoặc mọi danh mục nếu ngân sách tổng) trong tháng theo múi giờ user
      const result = await db.execute<UsageRow>(sql`
        select b.id, b.category_id, b.month, b.limit_amount, b.alerted_80_at, b.alerted_100_at,
          coalesce((
            select sum(t.amount) from transactions t
            where t.user_id = b.user_id
              and t.type = 'expense'
              and (b.category_id is null or t.category_id = b.category_id)
              and ${inMonth(sql`t.occurred_at`, month, tz)}
          ), 0) as spent
        from budgets b
        where b.user_id = ${userId} and b.month = ${month}
        order by b.category_id nulls first, b.created_at
      `)
      return result.rows.map(
        (r): BudgetAlertState => ({
          id: r.id,
          categoryId: r.category_id,
          month: r.month,
          limitAmount: Number(r.limit_amount),
          spent: Number(r.spent),
          alerted80At: toDate(r.alerted_80_at),
          alerted100At: toDate(r.alerted_100_at),
        }),
      )
    },

    async findById(userId, id) {
      const [row] = await db
        .select({ id: budgets.id, month: budgets.month, categoryId: budgets.categoryId })
        .from(budgets)
        .where(and(eq(budgets.userId, userId), eq(budgets.id, id)))
        .limit(1)
      return row ?? null
    },

    async create(userId, input) {
      const [row] = await db
        .insert(budgets)
        .values({ ...input, userId })
        .onConflictDoNothing()
        .returning({ id: budgets.id })
      return row?.id ?? null
    },

    async updateLimit(userId, id, limitAmount) {
      const rows = await db
        .update(budgets)
        .set({ limitAmount })
        .where(and(eq(budgets.userId, userId), eq(budgets.id, id)))
        .returning({ id: budgets.id })
      return rows.length > 0
    },

    async remove(userId, id) {
      const rows = await db
        .delete(budgets)
        .where(and(eq(budgets.userId, userId), eq(budgets.id, id)))
        .returning({ id: budgets.id })
      return rows.length > 0
    },

    async copyMonth(userId, from, to) {
      const result = await db.execute(sql`
        insert into budgets (user_id, category_id, month, limit_amount)
        select user_id, category_id, ${to}, limit_amount from budgets
        where user_id = ${userId} and month = ${from}
        on conflict do nothing
        returning id
      `)
      return result.rows.length
    },

    async setAlertFlags(userId, updates) {
      if (updates.length === 0) return
      const [first, ...rest] = updates.map((u) =>
        db
          .update(budgets)
          .set({ alerted80At: u.alerted80At, alerted100At: u.alerted100At })
          .where(and(eq(budgets.userId, userId), eq(budgets.id, u.id))),
      )
      await db.batch([first!, ...rest])
    },
  }
}

