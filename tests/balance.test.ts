import { beforeEach, describe, expect, it } from 'vitest'
import { balanceOnDay, buildBalanceReport, openingFromCurrent } from '../src/lib/schemas/balance'
import type { BalanceReport } from '../src/lib/schemas/balance'
import { createApp } from '../src/server/app'
import { fakeDeps, makeFakeStore, type FakeStore } from './fakes'

describe('buildBalanceReport', () => {
  it('tiền cuối ngày hôm trước thành tiền đầu ngày hôm sau', () => {
    const r = buildBalanceReport({
      openingBalance: 1_000_000,
      netAll: -150_000,
      netBeforeMonth: -100_000,
      days: [
        { day: '2026-12-03', income: 0, expense: 30_000 },
        { day: '2026-12-01', income: 50_000, expense: 70_000 },
      ],
    })
    expect(r.current).toBe(850_000)
    expect(r.monthStart).toBe(900_000)
    expect(r.days).toEqual([
      { day: '2026-12-01', income: 50_000, expense: 70_000, start: 900_000, end: 880_000 },
      { day: '2026-12-03', income: 0, expense: 30_000, start: 880_000, end: 850_000 },
    ])
  })

  it('chưa nhập số tiền ban đầu → tính như 0, giữ openingBalance = null', () => {
    const r = buildBalanceReport({ openingBalance: null, netAll: 200, netBeforeMonth: 0, days: [] })
    expect(r).toEqual({ openingBalance: null, current: 200, monthStart: 0, days: [] })
  })

  it('balanceOnDay: ngày không có giao dịch mang số dư của ngày gần nhất trước đó', () => {
    const r: BalanceReport = buildBalanceReport({
      openingBalance: 500,
      netAll: 300,
      netBeforeMonth: 100,
      days: [
        { day: '2026-12-02', income: 300, expense: 0 },
        { day: '2026-12-05', income: 0, expense: 100 },
      ],
    })
    expect(balanceOnDay(r, '2026-12-01')).toEqual({ start: 600, end: 600, income: 0, expense: 0 })
    expect(balanceOnDay(r, '2026-12-02')).toMatchObject({ start: 600, end: 900 })
    expect(balanceOnDay(r, '2026-12-04')).toMatchObject({ start: 900, end: 900 })
    expect(balanceOnDay(r, '2026-12-31')).toMatchObject({ start: 800, end: 800 })
  })

  it('openingFromCurrent', () => {
    expect(openingFromCurrent(1_000_000, -250_000)).toBe(1_250_000)
  })
})

describe('balance routes', () => {
  let store: FakeStore
  let app: ReturnType<typeof createApp>
  let token: string

  const call = (method: string, path: string, body?: unknown) =>
    app.request(`/api${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })

  beforeEach(async () => {
    store = makeFakeStore()
    app = createApp(fakeDeps(store))
    const res = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'M', email: 'm@x.vn', password: 'matkhau123' }),
    })
    token = ((await res.json()) as { accessToken: string }).accessToken
  })

  it('nhập "đang có X" → số dư ban đầu tự suy ra; số dư theo ngày tính theo giờ VN', async () => {
    const userId = store.users[0]!.id
    const food = store.categories.find((c) => c.userId === userId && c.type === 'expense')!
    const salary = store.categories.find((c) => c.userId === userId && c.type === 'income')!
    const add = (amount: number, categoryId: string, type: 'income' | 'expense', occurredAt: string) =>
      call('POST', '/transactions', { amount, categoryId, type, occurredAt })

    await add(5_000_000, salary.id, 'income', '2026-11-30T10:00:00+07:00')
    // 23:30 ngày 1/12 giờ VN = 16:30Z — vẫn là ngày 1/12
    await add(40_000, food.id, 'expense', '2026-12-01T23:30:00+07:00')
    await add(60_000, food.id, 'expense', '2026-12-02T08:00:00+07:00')

    const set = await call('PUT', '/settings/balance', { current: 2_000_000 })
    expect(set.status).toBe(200)
    expect(await set.json()).toMatchObject({ openingBalance: 2_000_000 - 4_900_000 })

    const res = await call('GET', '/reports/balance?month=2026-12')
    const body = (await res.json()) as BalanceReport
    expect(body.current).toBe(2_000_000)
    expect(body.monthStart).toBe(2_100_000)
    expect(body.days.map((d) => [d.day, d.start, d.end])).toEqual([
      ['2026-12-01', 2_100_000, 2_060_000],
      ['2026-12-02', 2_060_000, 2_000_000],
    ])
  })

  it('validate số tiền', async () => {
    const res = await call('PUT', '/settings/balance', { current: 1.5 })
    expect(res.status).toBe(400)
  })
})
