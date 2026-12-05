import { and, eq, sql } from 'drizzle-orm'
import type { Db } from '../db.js'
import { pushSubscriptions } from '../schema.js'
import type { PushSubscriptionRepo } from './types.js'

export function createPushSubscriptionRepo(db: Db): PushSubscriptionRepo {
  return {
    async upsert(userId, sub) {
      // Một trình duyệt chỉ thuộc 1 tài khoản: đăng nhập user khác trên cùng máy → chuyển sang user mới
      await db
        .insert(pushSubscriptions)
        .values({ userId, ...sub })
        .onConflictDoUpdate({
          target: pushSubscriptions.endpoint,
          set: { userId, p256dh: sub.p256dh, auth: sub.auth, userAgent: sub.userAgent },
        })
    },

    async remove(userId, endpoint) {
      await db
        .delete(pushSubscriptions)
        .where(and(eq(pushSubscriptions.userId, userId), eq(pushSubscriptions.endpoint, endpoint)))
    },

    async removeByEndpoint(endpoint) {
      await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint))
    },

    async listForUser(userId) {
      return db
        .select({ endpoint: pushSubscriptions.endpoint, p256dh: pushSubscriptions.p256dh, auth: pushSubscriptions.auth })
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.userId, userId))
    },

    async countForUser(userId) {
      const [row] = await db
        .select({ n: sql<string>`count(*)` })
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.userId, userId))
      return Number(row?.n ?? 0)
    },
  }
}
