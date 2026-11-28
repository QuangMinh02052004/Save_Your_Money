import { beforeEach, describe, expect, it } from 'vitest'
import { forecastGoal } from '../src/lib/schemas/goal'
import { createApp } from '../src/server/app'
import { fakeDeps, makeFakeStore, type FakeStore } from './fakes'

const now = new Date('2026-11-28T10:00:00Z')

describe('forecastGoal', () => {
  it('chưa nạp lần nào → không có ETA', () => {
    const f = forecastGoal({ targetAmount: 10_000_000, savedAmount: 0, deadline: null, recentDeposit90d: 0, firstDepositAt: null }, now)
    expect(f).toMatchObject({ percent: 0, remaining: 10_000_000, eta: null, onTrack: null, completed: false })
  })

  it('tốc độ 3tr/30 ngày, còn 6tr → khoảng 60 ngày', () => {
    const f = forecastGoal(
      {
        targetAmount: 10_000_000,
        savedAmount: 4_000_000,
        deadline: '2027-03-01',
        recentDeposit90d: 3_000_000,
        firstDepositAt: '2026-10-30T00:00:00Z',
      },
      now,
    )
    expect(f.dailyRate).toBe(100_000)
    expect(f.eta).toBe('2027-01-27')
    expect(f.onTrack).toBe(true)
    expect(f.percent).toBeCloseTo(0.4)
  })

  it('nạp lớn hôm qua không tạo dự báo ảo (cửa sổ tối thiểu 30 ngày)', () => {
    const f = forecastGoal(
      { targetAmount: 10_000_000, savedAmount: 3_000_000, deadline: null, recentDeposit90d: 3_000_000, firstDepositAt: '2026-11-27T00:00:00Z' },
      now,
    )
    expect(f.dailyRate).toBe(100_000)
  })

  it('chậm tiến độ → onTrack=false, tính số tiền cần mỗi tháng', () => {
    const f = forecastGoal(
      { targetAmount: 12_000_000, savedAmount: 0, deadline: '2027-05-28', recentDeposit90d: 900_000, firstDepositAt: '2026-08-01T00:00:00Z' },
      now,
    )
    expect(f.onTrack).toBe(false)
    expect(f.requiredPerMonth).toBeGreaterThan(1_900_000)
    expect(f.requiredPerMonth).toBeLessThan(2_100_000)
  })

  it('đã đạt → completed, 100%', () => {
    const f = forecastGoal({ targetAmount: 5, savedAmount: 7, deadline: '2026-01-01', recentDeposit90d: 0, firstDepositAt: null }, now)
    expect(f).toMatchObject({ completed: true, percent: 1, remaining: 0, onTrack: true, overdue: false })
  })

  it('quá hạn mà chưa đạt → overdue', () => {
    const f = forecastGoal({ targetAmount: 5, savedAmount: 1, deadline: '2026-11-01', recentDeposit90d: 0, firstDepositAt: null }, now)
    expect(f.overdue).toBe(true)
    expect(f.requiredPerMonth).toBeNull()
  })
})

describe('goals API', () => {
  let store: FakeStore
  let app: ReturnType<typeof createApp>
  beforeEach(() => {
    store = makeFakeStore()
    app = createApp(fakeDeps(store))
  })

  async function user(email: string) {
    const res = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'U', email, password: 'matkhau123' }),
    })
    const { accessToken } = (await res.json()) as { accessToken: string }
    return (method: string, path: string, body?: unknown) =>
      app.request(`/api${path}`, {
        method,
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
  }

  it('tạo mục tiêu, nạp tiền cộng saved, xoá khoản nạp trừ lại', async () => {
    const a = await user('a@x.vn')
    const goal = (await (await a('POST', '/goals', { name: 'Laptop', targetAmount: 20_000_000, deadline: null })).json()) as {
      id: string
      emoji: string
    }
    expect(goal.emoji).toBe('🎯')
    const dep = (await (await a('POST', `/goals/${goal.id}/deposits`, { amount: 5_000_000 })).json()) as {
      deposit: { id: string }
      goal: { savedAmount: number }
    }
    expect(dep.goal.savedAmount).toBe(5_000_000)
    expect((await a('DELETE', `/goals/${goal.id}/deposits/${dep.deposit.id}`)).status).toBe(204)
    const list = (await (await a('GET', '/goals')).json()) as { items: { savedAmount: number }[] }
    expect(list.items[0]?.savedAmount).toBe(0)
  })

  it('user khác không nạp/xem/xoá được mục tiêu', async () => {
    const a = await user('a@x.vn')
    const b = await user('b@x.vn')
    const goal = (await (await a('POST', '/goals', { name: 'Xe', targetAmount: 1_000, deadline: '2027-01-01' })).json()) as { id: string }
    expect((await b('POST', `/goals/${goal.id}/deposits`, { amount: 1 })).status).toBe(404)
    expect((await b('GET', `/goals/${goal.id}/deposits`)).status).toBe(404)
    expect((await b('DELETE', `/goals/${goal.id}`)).status).toBe(404)
    expect((await b('PATCH', `/goals/${goal.id}`, { name: 'hack' })).status).toBe(404)
  })

  it('validate deadline & số tiền', async () => {
    const a = await user('a@x.vn')
    expect((await a('POST', '/goals', { name: 'X', targetAmount: 0, deadline: null })).status).toBe(400)
    expect((await a('POST', '/goals', { name: 'X', targetAmount: 10, deadline: '31/12/2026' })).status).toBe(400)
  })
})
