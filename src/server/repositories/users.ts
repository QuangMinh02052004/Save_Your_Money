import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { DEFAULT_CATEGORIES } from '../../lib/schemas/category.js'
import type { Db } from '../db.js'
import { categories, settings, users } from '../schema.js'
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
  }
}
