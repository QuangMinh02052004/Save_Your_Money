import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { DEFAULT_CATEGORIES } from '../../lib/schemas/category.js'
import type { Db } from '../db.js'
import { budgets, categories, goalDeposits, goals, settings, transactions, users } from '../schema.js'
import type { UserRepo, UserRow } from './types.js'

export function createUserRepo(db: Db): UserRepo {
  return {
    async findByEmail(email) {
      const [row] = await db.select().from(users).where(eq(users.email, email)).limit(1)
      return row ?? null
    },

    async findById(id) {
      const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1)
      return row ?? null
    },

    async createWithDefaults({ email, name, passwordHash }) {
      const id = randomUUID()
      // neon-http batch = 1 transaction không tương tác → user, danh mục, settings tạo cùng lúc.
      const [inserted] = await db.batch([
        db.insert(users).values({ id, email, name, passwordHash }).returning(),
        db.insert(categories).values(
          DEFAULT_CATEGORIES.map((c) => ({ ...c, userId: id, isDefault: true })),
        ),
        db.insert(settings).values({ userId: id }),
      ])
      const user = inserted[0] as UserRow | undefined
      if (!user) throw new Error('Không tạo được user')
      return user
    },

    async wipeData(userId) {
      // Thứ tự theo FK: giao dịch (restrict danh mục) → ngân sách → mục tiêu (cascade deposits) → danh mục
      await db.batch([
        db.delete(transactions).where(eq(transactions.userId, userId)),
        db.delete(budgets).where(eq(budgets.userId, userId)),
        db.delete(goalDeposits).where(eq(goalDeposits.userId, userId)),
        db.delete(goals).where(eq(goals.userId, userId)),
        db.delete(categories).where(eq(categories.userId, userId)),
        db.insert(categories).values(DEFAULT_CATEGORIES.map((c) => ({ ...c, userId, isDefault: true }))),
        // ảnh chứng từ đã xoá theo giao dịch (cascade); số tiền ban đầu cũng về chưa nhập
        db.update(settings).set({ openingBalance: null, openingCash: null, openingPocket: null }).where(eq(settings.userId, userId)),
      ])
    },
  }
}
