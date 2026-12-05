import { and, eq, isNotNull, ne, sql } from 'drizzle-orm'
import type { Settings } from '../../lib/schemas/settings.js'
import type { Db } from '../db.js'
import { pushSubscriptions, settings, transactions } from '../schema.js'
import type { SettingsRepo } from './types.js'

type Row = typeof settings.$inferSelect

const toSettings = (r: Row): Settings => ({
  timezone: r.timezone,
  notifyTime: r.notifyTime ? r.notifyTime.slice(0, 5) : null,
  currency: r.currency,
  currencyDisplay: r.currencyDisplay,
  theme: r.theme,
  hasPushToken: Boolean(r.fcmToken),
  openingBalance: r.openingBalance === null ? null : Number(r.openingBalance),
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

    async getOpenings(userId) {
      const row = await getRow(userId)
      const num = (v: number | null) => (v === null ? null : Number(v))
      return { balance: num(row.openingBalance), cash: num(row.openingCash), pocket: num(row.openingPocket) }
    },

    async setOpenings(userId, value) {
      await getRow(userId)
      const [row] = await db
        .update(settings)
        .set({
          ...('balance' in value && { openingBalance: value.balance }),
          ...('cash' in value && { openingCash: value.cash }),
          ...('pocket' in value && { openingPocket: value.pocket }),
          updatedAt: sql`now()`,
        })
        .where(eq(settings.userId, userId))
        .returning()
      return toSettings(row!)
    },

    async getPushTarget(userId) {
      const row = await getRow(userId)
      return { fcmToken: row.fcmToken }
    },

    async claimDueReminders(windowMinutes) {
      // Giờ / ngày hiện tại theo múi giờ của từng user
      const localNow = sql`(now() at time zone ${settings.timezone})`
      const today = sql`(${localNow})::date`
      const rows = await db
        .update(settings)
        .set({ remindedOn: sql`${today}` })
        .where(
          and(
            isNotNull(settings.notifyTime),
            // đã tới giờ nhắc, trễ tối đa windowMinutes (cron có thể chạy muộn)
            sql`(${localNow})::time - ${settings.notifyTime} between interval '0' and make_interval(mins => ${windowMinutes}::int)`,
            sql`${settings.remindedOn} is distinct from ${today}`,
            sql`exists (select 1 from ${pushSubscriptions} where ${pushSubscriptions.userId} = ${settings.userId})`,
            // hôm nay đã ghi giao dịch thì thôi không nhắc
            sql`not exists (
              select 1 from ${transactions}
              where ${transactions.userId} = ${settings.userId}
                and ${transactions.occurredAt} >= ((${today})::timestamp at time zone ${settings.timezone})
            )`,
          ),
        )
        .returning({ userId: settings.userId })
      return rows.map((r) => r.userId)
    },

    async update(userId, data) {
      await getRow(userId)
      const write = db
        .update(settings)
        .set({ ...data, updatedAt: sql`now()` })
        .where(eq(settings.userId, userId))
        .returning()
      if (data.fcmToken) {
        // Một thiết bị chỉ thuộc 1 tài khoản: đổi người dùng trên cùng máy → gỡ token khỏi tài khoản cũ
        const [, rows] = await db.batch([
          db
            .update(settings)
            .set({ fcmToken: null })
            .where(and(eq(settings.fcmToken, data.fcmToken), ne(settings.userId, userId))),
          write,
        ])
        return toSettings(rows[0]!)
      }
      const [row] = await write
      return toSettings(row!)
    },
  }
}
