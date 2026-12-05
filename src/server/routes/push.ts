import { timingSafeEqual } from 'node:crypto'
import { Hono } from 'hono'
import { webPushSubscribeSchema, webPushUnsubscribeSchema, type WebPushInfo } from '../../lib/schemas/push.js'
import type { AppEnv } from '../deps.js'
import { ApiError } from '../errors.js'
import { requireAuth } from '../middleware/auth.js'
import { dailyReminderMessage } from '../services/notifier.js'
import { parseJson } from '../validate.js'

/** Web Push cho iPhone (Thêm vào MH chính) và trình duyệt */
export const pushRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get('/web', async (c) => {
    const body: WebPushInfo = {
      publicKey: c.var.deps.notifier()?.webPublicKey ?? null,
      devices: await c.var.deps.repos().pushSubscriptions.countForUser(c.var.userId),
    }
    return c.json(body)
  })
  .put('/web', async (c) => {
    const { endpoint, keys } = await parseJson(c, webPushSubscribeSchema)
    if (!c.var.deps.notifier()?.webPublicKey) {
      throw new ApiError(503, 'PUSH_DISABLED', 'Máy chủ chưa cấu hình thông báo đẩy')
    }
    await c.var.deps.repos().pushSubscriptions.upsert(c.var.userId, {
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      userAgent: c.req.header('User-Agent')?.slice(0, 300) ?? null,
    })
    return c.body(null, 204)
  })
  .delete('/web', async (c) => {
    const { endpoint } = await parseJson(c, webPushUnsubscribeSchema)
    await c.var.deps.repos().pushSubscriptions.remove(c.var.userId, endpoint)
    return c.body(null, 204)
  })

/** Cron đã tới giờ nhắc nhưng chạy trễ (GitHub Actions có thể chậm) → vẫn gửi trong khoảng này */
export const REMINDER_WINDOW_MINUTES = 180

const sameSecret = (a: string, b: string) => {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

/**
 * Gọi định kỳ (GitHub Actions mỗi ~10 phút, xem .github/workflows/daily-reminder.yml):
 * gửi "nhắc ghi chi tiêu" cho ai đã tới giờ nhắc mà hôm nay chưa ghi khoản nào.
 */
export const cronRoutes = new Hono<AppEnv>().on(['GET', 'POST'], '/daily-reminder', async (c) => {
  const secret = c.var.deps.cronSecret()
  if (!secret) throw new ApiError(503, 'CRON_DISABLED', 'Chưa cấu hình CRON_SECRET')
  const given = c.req.header('Authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  if (!sameSecret(given, secret)) throw new ApiError(401, 'UNAUTHORIZED', 'Sai khoá cron')

  const notifier = c.var.deps.notifier()
  if (!notifier?.webPublicKey) return c.json({ due: 0, sent: 0, skipped: 'web-push-disabled' })

  const repos = c.var.deps.repos()
  const userIds = await repos.settings.claimDueReminders(REMINDER_WINDOW_MINUTES)
  const results = await Promise.all(
    userIds.map((id) => notifier.sendToUser(repos, id, dailyReminderMessage(), { webOnly: true })),
  )
  return c.json({ due: userIds.length, sent: results.filter((r) => r === 'ok').length })
})
