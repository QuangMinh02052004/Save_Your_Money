import type { Context } from 'hono'
import type { BudgetAlert } from '../../lib/schemas/budget.js'
import type { AppEnv, Notifier } from '../deps.js'
import type { FcmClient, PushMessage } from './fcm.js'

const vnd = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 })
const money = (n: number) => `${vnd.format(Math.round(n)).replace(/\s/g, ' ')} ₫`

export function budgetAlertMessage(alert: BudgetAlert, name: string): PushMessage {
  const pct = Math.round((alert.spent / alert.limit) * 100)
  return alert.level === 100
    ? {
        title: `⚠️ Vượt ngân sách ${name}`,
        body: `Đã chi ${money(alert.spent)} / ${money(alert.limit)} (${pct}%) trong tháng ${alert.month.slice(5)}.`,
        data: { route: '/budgets', budgetId: alert.budgetId },
      }
    : {
        title: `Sắp hết ngân sách ${name}`,
        body: `Đã dùng ${pct}% hạn mức (${money(alert.spent)} / ${money(alert.limit)}).`,
        data: { route: '/budgets', budgetId: alert.budgetId },
      }
}

/** Gửi push qua FCM. Timeout ngắn để không làm chậm request ghi giao dịch. */
export function createPushNotifier(fcm: FcmClient, timeoutMs = 3000): Notifier & {
  send(c: Context<AppEnv>, msg: PushMessage): Promise<'ok' | 'no-token' | 'invalid-token' | 'error'>
} {
  async function send(c: Context<AppEnv>, msg: PushMessage) {
    const repos = c.var.deps.repos()
    const { fcmToken } = await repos.settings.getPushTarget(c.var.userId)
    if (!fcmToken) return 'no-token' as const
    const result = await Promise.race([
      fcm.send(fcmToken, msg),
      new Promise<'error'>((r) => setTimeout(() => r('error'), timeoutMs)),
    ])
    if (result === 'invalid-token') await repos.settings.update(c.var.userId, { fcmToken: null })
    return result
  }

  return {
    send,
    async budgetAlerts(c, alerts) {
      if (alerts.length === 0) return
      try {
        const categories = await c.var.deps.repos().categories.list(c.var.userId)
        const nameOf = (id: string | null) =>
          id ? (categories.find((x) => x.id === id)?.name ?? 'danh mục') : 'tổng chi tiêu'
        // gửi cảnh báo nặng nhất trước, tối đa 3 để không spam
        const top = [...alerts].sort((a, b) => b.level - a.level).slice(0, 3)
        for (const a of top) {
          const r = await send(c, budgetAlertMessage(a, nameOf(a.categoryId)))
          if (r === 'no-token' || r === 'invalid-token') break
        }
      } catch (err) {
        // push là best-effort: không làm hỏng request ghi giao dịch
        console.error('push failed', err)
      }
    },
  }
}
