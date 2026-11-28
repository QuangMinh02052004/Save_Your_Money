import { beforeEach, describe, expect, it } from 'vitest'
import { evaluateBudgetAlerts, monthInTimeZone, type BudgetAlertState } from '../src/lib/schemas/budget'
import { createApp } from '../src/server/app'
import { fakeDeps, makeFakeStore, type FakeStore } from './fakes'

const state = (spent: number, limit: number, flags: Partial<BudgetAlertState> = {}): BudgetAlertState => ({
  id: 'b1',
  categoryId: null,
  month: '2026-11',
  limitAmount: limit,
  spent,
  alerted80At: null,
  alerted100At: null,
  ...flags,
})

describe('evaluateBudgetAlerts', () => {
  const now = new Date('2026-11-28T00:00:00Z')

  it('dưới 80% → không cảnh báo', () => {
    expect(evaluateBudgetAlerts([state(790, 1000)], now)).toEqual({ alerts: [], updates: [] })
  })

  it('chạm 80% lần đầu → cảnh báo 80, đặt cờ', () => {
    const r = evaluateBudgetAlerts([state(800, 1000)], now)
    expect(r.alerts.map((a) => a.level)).toEqual([80])
    expect(r.updates).toEqual([{ id: 'b1', alerted80At: now, alerted100At: null }])
  })

  it('đã cảnh báo 80 → không lặp lại', () => {
    expect(evaluateBudgetAlerts([state(900, 1000, { alerted80At: now })], now).alerts).toEqual([])
  })

  it('vượt thẳng 100% → chỉ báo 100, đặt cả 2 cờ', () => {
    const r = evaluateBudgetAlerts([state(1200, 1000)], now)
    expect(r.alerts.map((a) => a.level)).toEqual([100])
    expect(r.updates[0]).toMatchObject({ alerted80At: now, alerted100At: now })
  })

  it('chi tiêu giảm xuống dưới ngưỡng → xoá cờ để có thể cảnh báo lại', () => {
    const r = evaluateBudgetAlerts([state(500, 1000, { alerted80At: now, alerted100At: now })], now)
    expect(r.alerts).toEqual([])
    expect(r.updates).toEqual([{ id: 'b1', alerted80At: null, alerted100At: null }])
  })
})

describe('monthInTimeZone', () => {
  it('23:30 UTC ngày 30/11 = 06:30 ngày 01/12 giờ Việt Nam', () => {
    expect(monthInTimeZone('2026-11-30T23:30:00Z', 'Asia/Ho_Chi_Minh')).toBe('2026-12')
    expect(monthInTimeZone('2026-11-30T23:30:00Z', 'UTC')).toBe('2026-11')
  })
})

describe('budgets API + cảnh báo sau khi ghi giao dịch', () => {
  let store: FakeStore
  let app: ReturnType<typeof createApp>

  beforeEach(() => {
    store = makeFakeStore()
    app = createApp(fakeDeps(store))
  })

  async function setup() {
    const res = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'U', email: 'u@x.vn', password: 'matkhau123' }),
    })
    const { accessToken, user } = (await res.json()) as { accessToken: string; user: { id: string } }
    const call = (method: string, path: string, body?: unknown) =>
      app.request(`/api${path}`, {
        method,
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    const cat = (name: string) => store.categories.find((c) => c.userId === user.id && c.name === name)!.id
    return { call, cat }
  }

  it('tạo ngân sách; trùng (danh mục, tháng) → 409; danh mục thu nhập → 400', async () => {
    const { call, cat } = await setup()
    expect((await call('POST', '/budgets', { categoryId: cat('Ăn uống'), month: '2026-11', limitAmount: 1_000_000 })).status).toBe(201)
    expect((await call('POST', '/budgets', { categoryId: cat('Ăn uống'), month: '2026-11', limitAmount: 5 })).status).toBe(409)
    expect((await call('POST', '/budgets', { categoryId: null, month: '2026-11', limitAmount: 9_000_000 })).status).toBe(201)
    expect((await call('POST', '/budgets', { categoryId: null, month: '2026-11', limitAmount: 1 })).status).toBe(409)
    expect((await call('POST', '/budgets', { categoryId: cat('Lương'), month: '2026-11', limitAmount: 1 })).status).toBe(400)
  })

  it('giao dịch đẩy chi tiêu qua 80% rồi 100% → trả alerts đúng lúc, không lặp', async () => {
    const { call, cat } = await setup()
    await call('POST', '/budgets', { categoryId: cat('Ăn uống'), month: '2026-11', limitAmount: 1_000_000 })
    const spend = async (amount: number) => {
      const res = await call('POST', '/transactions', {
        amount,
        type: 'expense',
        categoryId: cat('Ăn uống'),
        occurredAt: '2026-11-20T12:00:00Z',
      })
      return ((await res.json()) as { alerts: { level: number }[] }).alerts.map((a) => a.level)
    }
    expect(await spend(500_000)).toEqual([])
    expect(await spend(350_000)).toEqual([80])
    expect(await spend(10_000)).toEqual([])
    expect(await spend(200_000)).toEqual([100])

    const list = (await (await call('GET', '/budgets?month=2026-11')).json()) as {
      items: { status: string; spent: number }[]
    }
    expect(list.items[0]).toMatchObject({ status: 'exceeded', spent: 1_060_000 })
  })

  it('sao chép ngân sách sang tháng sau', async () => {
    const { call, cat } = await setup()
    await call('POST', '/budgets', { categoryId: cat('Ăn uống'), month: '2026-11', limitAmount: 1_000_000 })
    await call('POST', '/budgets', { categoryId: null, month: '2026-11', limitAmount: 9_000_000 })
    const res = await call('POST', '/budgets/copy', { from: '2026-11', to: '2026-12' })
    expect(await res.json()).toMatchObject({ copied: 2 })
    const again = await call('POST', '/budgets/copy', { from: '2026-11', to: '2026-12' })
    expect(await again.json()).toMatchObject({ copied: 0 })
  })
})
