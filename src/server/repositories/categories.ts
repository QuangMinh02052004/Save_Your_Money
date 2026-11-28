import { and, asc, desc, eq, ne, sql } from 'drizzle-orm'
import type { Category } from '../../lib/schemas/category.js'
import type { Db } from '../db.js'
import { categories, transactions } from '../schema.js'
import type { CategoryRepo } from './types.js'

const columns = {
  id: categories.id,
  name: categories.name,
  type: categories.type,
  icon: categories.icon,
  color: categories.color,
  isDefault: categories.isDefault,
  isFallback: categories.isFallback,
}

const cast = (row: unknown) => row as Category

export function createCategoryRepo(db: Db): CategoryRepo {
  return {
    async list(userId) {
      const rows = await db
        .select(columns)
        .from(categories)
        .where(eq(categories.userId, userId))
        // mặc định trước, fallback cuối cùng, còn lại theo thời gian tạo
        .orderBy(asc(categories.type), asc(categories.isFallback), desc(categories.isDefault), asc(categories.createdAt))
      return rows.map(cast)
    },

    async findById(userId, id) {
      const [row] = await db
        .select(columns)
        .from(categories)
        .where(and(eq(categories.userId, userId), eq(categories.id, id)))
        .limit(1)
      return row ? cast(row) : null
    },

    async findFallback(userId, type) {
      const [row] = await db
        .select(columns)
        .from(categories)
        .where(and(eq(categories.userId, userId), eq(categories.type, type), eq(categories.isFallback, true)))
        .limit(1)
      return row ? cast(row) : null
    },

    async existsByName(userId, type, name, excludeId) {
      const conds = [
        eq(categories.userId, userId),
        eq(categories.type, type),
        sql`lower(${categories.name}) = lower(${name})`,
      ]
      if (excludeId) conds.push(ne(categories.id, excludeId))
      const [row] = await db.select({ id: categories.id }).from(categories).where(and(...conds)).limit(1)
      return Boolean(row)
    },

    async create(userId, input) {
      const [row] = await db
        .insert(categories)
        .values({ ...input, userId, isDefault: false, isFallback: false })
        .returning(columns)
      return cast(row)
    },

    async update(userId, id, input) {
      if (Object.keys(input).length === 0) return this.findById(userId, id)
      const [row] = await db
        .update(categories)
        .set(input)
        .where(and(eq(categories.userId, userId), eq(categories.id, id)))
        .returning(columns)
      return row ? cast(row) : null
    },

    async removeAndReassign(userId, id, fallbackId) {
      await db.batch([
        db
          .update(transactions)
          .set({ categoryId: fallbackId })
          .where(and(eq(transactions.userId, userId), eq(transactions.categoryId, id))),
        db.delete(categories).where(and(eq(categories.userId, userId), eq(categories.id, id))),
      ])
    },
  }
}
