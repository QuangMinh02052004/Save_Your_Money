import type { BudgetAlert } from '../../lib/schemas/budget.js'
import type { Notifier, PushOutcome, Repos } from '../deps.js'
import type { FcmClient, PushMessage, SendResult } from './fcm.js'
import type { WebPushClient } from './webpush.js'

const vnd = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 })
const money = (n: number) => `${vnd.format(Math.round(n)).replace(/\s/g, ' ')} ₫`

export function budgetAlertMessage(alert: BudgetAlert, name: string): PushMessage {
  const pct = Math.round((alert.spent / alert.limit) * 100)
  const left = alert.limit - alert.spent
  const tag = `budget-${alert.budgetId}`
  return alert.level === 100
    ? {
        title: `⚠️ Vượt ngân sách ${name}`,
        body: `Đã chi ${money(alert.spent)} / ${money(alert.limit)} (${pct}%) trong tháng ${alert.month.slice(5)}.`,
        data: { route: '/budgets', budgetId: alert.budgetId },
        tag,
      }
    : {
        title: `Sắp hết ngân sách ${name}`,
        body: `Đã dùng ${pct}% hạn mức — còn được chi ${money(left)} (${money(alert.spent)} / ${money(alert.limit)}).`,
        data: { route: '/budgets', budgetId: alert.budgetId },
        tag,
      }
}

export const dailyReminderMessage = (): PushMessage => ({
  title: 'Sổ Tiết Kiệm 📝',
  body: 'Hôm nay bạn chưa ghi khoản chi nào. Ghi lại ngay, mất chưa tới 10 giây!',
  data: { route: '/?add=1' },
  tag: 'daily-reminder',
})

/**
 * Gửi push tới mọi thiết bị của user: Android (FCM) và iPhone / trình duyệt (Web Push).
 * Timeout ngắn để không làm chậm request ghi giao dịch. Token / subscription hỏng tự bị xoá.
 */
export function createPushNotifier(
  clients: { fcm?: FcmClient | null; web?: WebPushClient | null },
  timeoutMs = 3000,
): Notifier {
  const { fcm = null, web = null } = clients
  const withTimeout = (p: Promise<SendResult>) =>
    Promise.race([p, new Promise<'error'>((r) => setTimeout(() => r('error'), timeoutMs))])

  async function sendToUser(repos: Repos, userId: string, msg: PushMessage, opts: { webOnly?: boolean } = {}): Promise<PushOutcome> {
    const jobs: Promise<SendResult>[] = []

    if (fcm && !opts.webOnly) {
      const { fcmToken } = await repos.settings.getPushTarget(userId)
      if (fcmToken) {
        jobs.push(
          withTimeout(fcm.send(fcmToken, msg)).then(async (r) => {
            if (r === 'invalid-token') await repos.settings.update(userId, { fcmToken: null })
            return r
          }),
        )
      }
    }

    if (web) {
      for (const sub of await repos.pushSubscriptions.listForUser(userId)) {
        jobs.push(
          withTimeout(web.send(sub, msg)).then(async (r) => {
            if (r === 'invalid-token') await repos.pushSubscriptions.removeByEndpoint(sub.endpoint)
            return r
          }),
        )
      }
    }

    if (jobs.length === 0) return 'no-token'
    const results = await Promise.all(jobs)
    if (results.includes('ok')) return 'ok'
    if (results.every((r) => r === 'invalid-token')) return 'invalid-token'
    return 'error'
  }

  return {
    webPublicKey: web?.publicKey ?? null,
    sendToUser,
    send: (c, msg) => sendToUser(c.var.deps.repos(), c.var.userId, msg),
    async budgetAlerts(c, alerts) {
      if (alerts.length === 0) return
      try {
        const repos = c.var.deps.repos()
        const categories = await repos.categories.list(c.var.userId)
        const nameOf = (id: string | null) =>
          id ? (categories.find((x) => x.id === id)?.name ?? 'danh mục') : 'tổng chi tiêu'
        // gửi cảnh báo nặng nhất trước, tối đa 3 để không spam
        const top = [...alerts].sort((a, b) => b.level - a.level).slice(0, 3)
        for (const a of top) {
          const r = await sendToUser(repos, c.var.userId, budgetAlertMessage(a, nameOf(a.categoryId)))
          if (r === 'no-token' || r === 'invalid-token') break
        }
      } catch (err) {
        // push là best-effort: không làm hỏng request ghi giao dịch
        console.error('push failed', err)
      }
    },
  }
}
