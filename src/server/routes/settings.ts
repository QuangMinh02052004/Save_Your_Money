import { Hono, type Context } from 'hono'
import { z } from 'zod'
import { setBalanceSchema, walletTransferSchema } from '../../lib/schemas/balance.js'
import { monthInTimeZone } from '../../lib/schemas/budget.js'
import { settingsUpdateSchema } from '../../lib/schemas/settings.js'
import type { AppEnv } from '../deps.js'
import { ApiError } from '../errors.js'
import { requireAuth } from '../middleware/auth.js'
import { buildTransactionsCsv } from '../services/csv.js'
import { parseJson } from '../validate.js'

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
  /** "Tôi đang có X trong bóp, Y trong tài khoản" → lưu số dư ban đầu tương ứng. */
  .put('/balance', async (c) => {
    const input = await parseJson(c, setBalanceSchema)
    const repos = c.var.deps.repos()
    const { netAll, netCash } = await netTotals(c)
    if ('current' in input) return c.json(await repos.settings.setOpenings(c.var.userId, { balance: input.current - netAll }))
    return c.json(
      await repos.settings.setOpenings(c.var.userId, {
        balance: input.cash + input.bank - netAll,
        cash: input.cash - netCash,
      }),
    )
  })
  /** Rút tiền từ tài khoản ra bóp / nạp tiền trong bóp vào tài khoản. Tổng không đổi. */
  .post('/balance/transfer', async (c) => {
    const { direction, amount } = await parseJson(c, walletTransferSchema)
    const repos = c.var.deps.repos()
    const [openings, { netAll, netCash }] = await Promise.all([repos.settings.getOpenings(c.var.userId), netTotals(c)])
    if (openings.balance === null || openings.cash === null) {
      throw new ApiError(409, 'WALLET_NOT_SET', 'Hãy nhập tiền trong bóp và trong tài khoản trước')
    }
    const cash = openings.cash + netCash
    const bank = openings.balance + netAll - cash
    const available = direction === 'withdraw' ? bank : cash
    if (amount > available) {
      const where = direction === 'withdraw' ? 'Tài khoản' : 'Trong bóp'
      throw new ApiError(400, 'INSUFFICIENT_FUNDS', `${where} chỉ còn ${Math.max(available, 0).toLocaleString('vi-VN')} ₫`)
    }
    const cashDelta = direction === 'withdraw' ? amount : -amount
    return c.json(await repos.settings.setOpenings(c.var.userId, { cash: openings.cash + cashDelta }))
  })
  /** Gửi thông báo thử tới thiết bị đã đăng ký FCM */
  .post('/push-test', async (c) => {
    const notifier = c.var.deps.notifier()
    if (!notifier?.send) throw new ApiError(503, 'PUSH_DISABLED', 'Máy chủ chưa cấu hình Firebase (FCM)')
    const result = await notifier.send(c, {
      title: 'Sổ Tiết Kiệm 🔔',
      body: 'Thông báo đẩy đã hoạt động!',
      data: { route: '/settings' },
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
