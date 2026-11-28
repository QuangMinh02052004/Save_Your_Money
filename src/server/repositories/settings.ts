import { eq, sql } from 'drizzle-orm'
import type { Settings } from '../../lib/schemas/settings.js'
import type { Db } from '../db.js'
import { settings } from '../schema.js'
import type { SettingsRepo } from './types.js'

type Row = typeof settings.$inferSelect

const toSettings = (r: Row): Settings => ({
  timezone: r.timezone,
  notifyTime: r.notifyTime ? r.notifyTime.slice(0, 5) : null,
  currency: r.currency,
  currencyDisplay: r.currencyDisplay,
  theme: r.theme,
  hasPushToken: Boolean(r.fcmToken),
})

export function createSettingsRepo(db: Db): SettingsRepo {
  async function getRow(userId: string): Promise<Row> {
    const [row] = await db.select().from(settings).where(eq(settings.userId, userId)).limit(1)
    if (row) return row
    // phòng hờ user cũ chưa có dòng settings
    const [created] = await db
      .insert(settings)
      .values({ userId })
      .onConflictDoNothing()
      .returning()
    if (created) return created
    const [again] = await db.select().from(settings).where(eq(settings.userId, userId)).limit(1)
    return again!
  }

  return {
    async get(userId) {
      return toSettings(await getRow(userId))
    },

    async getTimezone(userId) {
      return (await getRow(userId)).timezone
    },

    async getPushTarget(userId) {
      const row = await getRow(userId)
      return { fcmToken: row.fcmToken }
    },

    async update(userId, data) {
      await getRow(userId)
      const [row] = await db
        .update(settings)
        .set({ ...data, updatedAt: sql`now()` })
        .where(eq(settings.userId, userId))
        .returning()
      return toSettings(row!)
    },
  }
}
