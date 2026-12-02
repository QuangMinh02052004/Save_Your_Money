import { beforeEach, describe, expect, it } from 'vitest'
import { balanceOnDay, buildBalanceReport, openingFromCurrent, walletPercents } from '../src/lib/schemas/balance'
import type { BalanceReport } from '../src/lib/schemas/balance'
import { createApp } from '../src/server/app'
import { fakeDeps, makeFakeStore, type FakeStore } from './fakes'

describe('buildBalanceReport', () => {
  it('tiền cuối ngày hôm trước thành tiền đầu ngày hôm sau', () => {
    const r = buildBalanceReport({
      openingBalance: 1_000_000,
      openingCash: null,
      openingPocket: null,
      netAll: -150_000,
      netCash: 0,
      netPocket: 0,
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
    const r = buildBalanceReport({
      openingBalance: null,
      openingCash: 500,
      openingPocket: null,
      netAll: 200,
      netCash: 50,
      netPocket: 0,
      netBeforeMonth: 0,
      days: [],
    })
    expect(r).toEqual({ openingBalance: null, current: 200, wallets: null, monthStart: 0, days: [] })
  })

  it('balanceOnDay: ngày không có giao dịch mang số dư của ngày gần nhất trước đó', () => {
    const r: BalanceReport = buildBalanceReport({
      openingBalance: 500,
      openingCash: null,
      openingPocket: null,
      netAll: 300,
      netCash: 0,
      netPocket: 0,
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

  it('tách ví: tiền trong bóp = ban đầu + thu/chi tiền mặt, tài khoản = phần còn lại', () => {
    const r = buildBalanceReport({
      openingBalance: 1_000,
      openingCash: 300,
      openingPocket: 100,
      netAll: -200,
      netCash: -50,
      netPocket: -30,
      netBeforeMonth: 0,
      days: [],
    })
    expect(r.current).toBe(800)
    expect(r.wallets).toEqual({ cash: 250, pocket: 70, bank: 480 })
    // đã tách bóp nhưng chưa có túi (dữ liệu cũ) → túi tính từ 0
    const old = buildBalanceReport({ ...r, openingBalance: 1_000, openingCash: 300, openingPocket: null, netAll: 0, netCash: 0, netPocket: 0, netBeforeMonth: 0, days: [] })
    expect(old.wallets).toEqual({ cash: 300, pocket: 0, bank: 700 })
  })

  it('walletPercents: tổng luôn 100%, bỏ qua số âm', () => {
    expect(walletPercents({ cash: 800_000, pocket: 35_000, bank: 1_900_000 })).toEqual({ cash: 29, pocket: 1, bank: 70 })
    expect(walletPercents({ cash: 1, pocket: 1, bank: 1 })).toEqual({ cash: 34, pocket: 33, bank: 33 })
    expect(walletPercents({ cash: 500, pocket: 0, bank: -200 })).toEqual({ cash: 100, pocket: 0, bank: 0 })
    expect(walletPercents({ cash: 0, pocket: 0, bank: 0 })).toEqual({ cash: 0, pocket: 0, bank: 0 })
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

  it('tách 3 nguồn tiền theo phương thức thanh toán; chuyển tiền giữa các nguồn giữ nguyên tổng', async () => {
    const userId = store.users[0]!.id
    const food = store.categories.find((c) => c.userId === userId && c.type === 'expense')!
    const add = (amount: number, paymentMethod: string) =>
      call('POST', '/transactions', { amount, categoryId: food.id, type: 'expense', paymentMethod, occurredAt: '2026-12-01T09:00:00+07:00' })
    const move = (from: string, to: string, amount: number) => call('POST', '/settings/balance/transfer', { from, to, amount })
    const balance = async () => ((await (await call('GET', '/reports/balance?month=2026-12')).json()) as BalanceReport)
    await add(30_000, 'cash')
    await add(100_000, 'card')

    // chưa nhập nguồn tiền → không chuyển được
    expect((await move('bank', 'cash', 1)).status).toBe(409)

    expect((await call('PUT', '/settings/balance', { cash: 200_000, pocket: 50_000, bank: 1_000_000 })).status).toBe(200)
    expect((await balance()).wallets).toEqual({ cash: 200_000, pocket: 50_000, bank: 1_000_000 })

    // tiêu 50k bóp, 10k túi, 20k chuyển khoản
    await add(50_000, 'cash')
    await add(10_000, 'pocket')
    await add(20_000, 'bank_transfer')
    let b = await balance()
    expect(b.wallets).toEqual({ cash: 150_000, pocket: 40_000, bank: 980_000 })
    expect(b.current).toBe(1_170_000)

    // rút 500k ra bóp, rồi bỏ 100k từ bóp ra túi
    expect((await move('bank', 'cash', 500_000)).status).toBe(200)
    expect((await move('cash', 'pocket', 100_000)).status).toBe(200)
    b = await balance()
    expect(b.wallets).toEqual({ cash: 550_000, pocket: 140_000, bank: 480_000 })
    expect(b.current).toBe(1_170_000)

    // chuyển quá số đang có → báo lỗi, không đổi gì
    const tooMuch = await move('pocket', 'bank', 200_000)
    expect(tooMuch.status).toBe(400)
    expect(((await tooMuch.json()) as { error: { message: string } }).error.message).toContain('Trong túi')
    expect((await balance()).wallets).toEqual({ cash: 550_000, pocket: 140_000, bank: 480_000 })

    // cùng 1 nguồn → không hợp lệ
    expect((await move('cash', 'cash', 1)).status).toBe(400)

    expect((await move('pocket', 'bank', 140_000)).status).toBe(200)
    expect((await balance()).wallets).toEqual({ cash: 550_000, pocket: 0, bank: 620_000 })
  })

  it('bản app cũ chỉ gửi { cash, bank } → túi = 0', async () => {
    expect((await call('PUT', '/settings/balance', { cash: 100, bank: 900 })).status).toBe(200)
    const b = (await (await call('GET', '/reports/balance?month=2026-12')).json()) as BalanceReport
    expect(b.wallets).toEqual({ cash: 100, pocket: 0, bank: 900 })
  })

  it('validate số tiền', async () => {
    const res = await call('PUT', '/settings/balance', { current: 1.5 })
    expect(res.status).toBe(400)
  })
})
