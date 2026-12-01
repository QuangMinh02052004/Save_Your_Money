import { and, desc, eq, ilike, sql, type SQL } from 'drizzle-orm'
import type { Paginated } from '../../lib/schemas/common.js'
import type { Transaction, TransactionData, TransactionUpdate } from '../../lib/schemas/transaction.js'
import type { Db } from '../db.js'
import { transactions } from '../schema.js'
import { decodeCursor, encodeCursor, escapeLike, inMonth } from '../sql.js'
import type { TransactionFilters, TransactionRepo } from './types.js'

const columns = {
  id: transactions.id,
  amount: transactions.amount,
  type: transactions.type,
  categoryId: transactions.categoryId,
  note: transactions.note,
  paymentMethod: transactions.paymentMethod,
  occurredAt: transactions.occurredAt,
  createdAt: transactions.createdAt,
  // Viết tay tên bảng: drizzle bỏ tiền tố bảng trong select 1 bảng → "id" bị hiểu là attachments.id
  attachmentCount: sql<number>`(select count(*)::int from "attachments" "a" where "a"."transaction_id" = "transactions"."id")`,
}

type Row = Omit<Transaction, 'occurredAt' | 'createdAt'> & { occurredAt: Date; createdAt: Date }

export const toTransaction = (r: Row): Transaction => ({
  ...r,
  amount: Number(r.amount),
  attachmentCount: Number(r.attachmentCount),
  occurredAt: r.occurredAt.toISOString(),
  createdAt: r.createdAt.toISOString(),
})

export function buildTransactionWhere(userId: string, f: TransactionFilters): SQL {
  const conds: SQL[] = [eq(transactions.userId, userId)]
  if (f.month) conds.push(inMonth(transactions.occurredAt, f.month, f.timezone))
  if (f.from) conds.push(sql`${transactions.occurredAt} >= ${f.from}::timestamptz`)
  if (f.to) conds.push(sql`${transactions.occurredAt} < ${f.to}::timestamptz`)
  if (f.type) conds.push(eq(transactions.type, f.type))
  if (f.categoryId) conds.push(eq(transactions.categoryId, f.categoryId))
  if (f.paymentMethod) conds.push(eq(transactions.paymentMethod, f.paymentMethod))
  if (f.q) conds.push(ilike(transactions.note, `%${escapeLike(f.q)}%`))
  return and(...conds) as SQL
}

export function createTransactionRepo(db: Db): TransactionRepo {
  return {
    async list(userId, filters, page): Promise<Paginated<Transaction>> {
      const where = [buildTransactionWhere(userId, filters)]
      const cursor = decodeCursor(page.cursor)
      if (cursor) {
        where.push(
          sql`(${transactions.occurredAt}, ${transactions.id}) < (${cursor.t}::timestamptz, ${cursor.id}::uuid)`,
        )
      }
      const rows = await db
        .select(columns)
        .from(transactions)
        .where(and(...where))
        .orderBy(desc(transactions.occurredAt), desc(transactions.id))
        .limit(page.limit + 1)

      const hasMore = rows.length > page.limit
      const items = rows.slice(0, page.limit).map(toTransaction)
      const last = items.at(-1)
      return {
        items,
        nextCursor: hasMore && last ? encodeCursor({ t: last.occurredAt, id: last.id }) : null,
      }
    },

    async findById(userId, id) {
      const [row] = await db
        .select(columns)
        .from(transactions)
        .where(and(eq(transactions.userId, userId), eq(transactions.id, id)))
        .limit(1)
      return row ? toTransaction(row) : null
    },

    async create(userId, data: TransactionData) {
      const [row] = await db
        .insert(transactions)
        .values({ ...data, userId, occurredAt: new Date(data.occurredAt) })
        .returning(columns)
      return toTransaction(row!)
    },

    async update(userId, id, data: TransactionUpdate) {
      const { occurredAt, ...rest } = data
      const [row] = await db
        .update(transactions)
        .set({ ...rest, ...(occurredAt ? { occurredAt: new Date(occurredAt) } : {}) })
        .where(and(eq(transactions.userId, userId), eq(transactions.id, id)))
        .returning(columns)
      return row ? toTransaction(row) : null
    },

    async remove(userId, id) {
      const rows = await db
        .delete(transactions)
        .where(and(eq(transactions.userId, userId), eq(transactions.id, id)))
        .returning({ id: transactions.id })
      return rows.length > 0
    },

    async exportAll(userId) {
      const rows = await db
        .select(columns)
        .from(transactions)
        .where(eq(transactions.userId, userId))
        .orderBy(desc(transactions.occurredAt))
      return rows.map(toTransaction)
    },
  }
}
