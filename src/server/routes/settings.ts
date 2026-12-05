import { Hono, type Context } from 'hono'
import { z } from 'zod'
import { buildBalanceReport, setBalanceSchema, walletTransferSchema, type Wallet } from '../../lib/schemas/balance.js'
import { monthInTimeZone } from '../../lib/schemas/budget.js'
import { settingsUpdateSchema } from '../../lib/schemas/settings.js'
import type { AppEnv } from '../deps.js'
import { ApiError } from '../errors.js'
import { requireAuth } from '../middleware/auth.js'
import { buildTransactionsCsv } from '../services/csv.js'
import { parseJson } from '../validate.js'

const WALLET_NAMES: Record<Wallet, string> = { cash: 'Trong bóp', pocket: 'Trong túi', bank: 'Tài khoản' }

async function netTotals(c: Context<AppEnv>) {
  const repos = c.var.deps.repos()
  const tz = await repos.settings.getTimezone(c.var.userId)
  return repos.reports.balanceTotals(c.var.userId, monthInTimeZone(new Date(), tz), tz)
}

export const DELETE_CONFIRM_PHRASE = 'XOÁ DỮ LIỆU'

export const settingsRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get('/', async (c) => c.json(await c.var.deps.repos().settings.get(c.var.userId)))
  .patch('/', async (c) => {
    const input = await parseJson(c, settingsUpdateSchema)
    return c.json(await c.var.deps.repos().settings.update(c.var.userId, input))
  })
  /** "Tôi đang có X trong bóp, Y trong túi, Z trong tài khoản" → lưu số dư ban đầu tương ứng. */
  .put('/balance', async (c) => {
    const input = await parseJson(c, setBalanceSchema)
    const repos = c.var.deps.repos()
    const { netAll, netCash, netPocket } = await netTotals(c)
    if ('current' in input) return c.json(await repos.settings.setOpenings(c.var.userId, { balance: input.current - netAll }))
    return c.json(
      await repos.settings.setOpenings(c.var.userId, {
        balance: input.cash + input.pocket + input.bank - netAll,
        cash: input.cash - netCash,
        pocket: input.pocket - netPocket,
      }),
    )
  })
  /**
   * Chuyển tiền giữa bóp / túi / tài khoản. Tổng không đổi nên chỉ dịch số dư ban đầu
   * của bóp và túi (tài khoản = tổng − bóp − túi tự cân lại).
   */
  .post('/balance/transfer', async (c) => {
    const { from, to, amount } = await parseJson(c, walletTransferSchema)
    const repos = c.var.deps.repos()
    const [openings, totals] = await Promise.all([repos.settings.getOpenings(c.var.userId), netTotals(c)])
    const report = buildBalanceReport({
      openingBalance: openings.balance,
      openingCash: openings.cash,
      openingPocket: openings.pocket,
      ...totals,
    })
    if (!report.wallets) {
      throw new ApiError(409, 'WALLET_NOT_SET', 'Hãy nhập tiền trong bóp, trong túi và trong tài khoản trước')
    }
    const available = report.wallets[from]
    if (amount > available) {
      throw new ApiError(
        400,
        'INSUFFICIENT_FUNDS',
        `${WALLET_NAMES[from]} chỉ còn ${Math.max(available, 0).toLocaleString('vi-VN')} ₫`,
      )
    }
    const opening = { cash: openings.cash ?? 0, pocket: openings.pocket ?? 0 }
    const shift = (w: Wallet) => (w === from ? -amount : w === to ? amount : 0)
    return c.json(
      await repos.settings.setOpenings(c.var.userId, {
        cash: opening.cash + shift('cash'),
        pocket: opening.pocket + shift('pocket'),
      }),
    )
  })
  /** Gửi thông báo thử tới mọi thiết bị của user (Android FCM + iPhone / trình duyệt) */
  .post('/push-test', async (c) => {
    const notifier = c.var.deps.notifier()
    if (!notifier) throw new ApiError(503, 'PUSH_DISABLED', 'Máy chủ chưa cấu hình thông báo đẩy')
    const result = await notifier.send(c, {
      title: 'Sổ Tiết Kiệm 🔔',
      body: 'Thông báo đã hoạt động! Bạn sẽ nhận cảnh báo ngân sách và lời nhắc ghi chi tiêu ở đây.',
      data: { route: '/settings' },
      tag: 'push-test',
    })
    if (result === 'no-token') throw new ApiError(409, 'NO_DEVICE', 'Thiết bị chưa đăng ký nhận thông báo')
    if (result === 'invalid-token') throw new ApiError(409, 'NO_DEVICE', 'Thiết bị đã hết hạn đăng ký, hãy mở lại app')
    if (result === 'error') throw new ApiError(502, 'PUSH_FAILED', 'Gửi thông báo thất bại, thử lại sau')
    return c.json({ ok: true })
  })

export const accountRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get('/export/transactions.csv', async (c) => {
    const repos = c.var.deps.repos()
    const [items, categories, tz] = await Promise.all([
      repos.transactions.exportAll(c.var.userId),
      repos.categories.list(c.var.userId),
      repos.settings.getTimezone(c.var.userId),
    ])
    const stamp = new Date().toISOString().slice(0, 10)
    return c.body(buildTransactionsCsv(items, categories, tz), 200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="so-tiet-kiem-${stamp}.csv"`,
      'Cache-Control': 'no-store',
    })
  })
  /** Xoá toàn bộ dữ liệu tài chính (giữ tài khoản + cài đặt), tạo lại danh mục mặc định. */
  .delete('/data', async (c) => {
    await parseJson(
      c,
      z.object({ confirm: z.literal(DELETE_CONFIRM_PHRASE, { error: `Hãy gõ chính xác "${DELETE_CONFIRM_PHRASE}"` }) }),
    )
    await c.var.deps.repos().users.wipeData(c.var.userId)
    return c.body(null, 204)
  })
