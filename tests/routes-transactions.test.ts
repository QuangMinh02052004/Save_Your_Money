import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../src/server/app'
import { fakeDeps, makeFakeStore, type FakeStore } from './fakes'

let store: FakeStore
let app: ReturnType<typeof createApp>

beforeEach(() => {
  store = makeFakeStore()
  app = createApp(fakeDeps(store))
})

async function registerUser(email: string) {
  const res = await app.request('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'U', email, password: 'matkhau123' }),
  })
  const { accessToken, user } = (await res.json()) as { accessToken: string; user: { id: string } }
  const cat = (name: string) => store.categories.find((c) => c.userId === user.id && c.name === name)!
  return { token: accessToken, userId: user.id, cat }
}

const req = (token: string, method: string, path: string, body?: unknown) =>
  app.request(`/api${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

const tx = (categoryId: string, extra: Record<string, unknown> = {}) => ({
  amount: 45000,
  type: 'expense',
  categoryId,
  note: 'Phở bò',
  paymentMethod: 'cash',
  occurredAt: '2026-11-28T12:00:00+07:00',
  ...extra,
})

describe('transactions API', () => {
  it('tạo giao dịch hợp lệ → 201 kèm alerts', async () => {
    const a = await registerUser('a@x.vn')
    const res = await req(a.token, 'POST', '/transactions', tx(a.cat('Ăn uống').id))
    expect(res.status).toBe(201)
    const body = (await res.json()) as { transaction: { amount: number; userId?: string }; alerts: unknown[] }
    expect(body.transaction.amount).toBe(45000)
    expect(body.transaction).not.toHaveProperty('userId')
    expect(body.alerts).toEqual([])
  })

  it('validate: số tiền âm / số lẻ / thiếu danh mục', async () => {
    const a = await registerUser('a@x.vn')
    const id = a.cat('Ăn uống').id
    expect((await req(a.token, 'POST', '/transactions', tx(id, { amount: -1 }))).status).toBe(400)
    expect((await req(a.token, 'POST', '/transactions', tx(id, { amount: 10.5 }))).status).toBe(400)
    expect((await req(a.token, 'POST', '/transactions', tx(''))).status).toBe(400)
  })

  it('không dùng được danh mục của user khác', async () => {
    const a = await registerUser('a@x.vn')
    const b = await registerUser('b@x.vn')
    const res = await req(a.token, 'POST', '/transactions', tx(b.cat('Ăn uống').id))
    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ error: { code: 'INVALID_CATEGORY' } })
  })

  it('danh mục thu nhập cho giao dịch chi → CATEGORY_TYPE_MISMATCH', async () => {
    const a = await registerUser('a@x.vn')
    const res = await req(a.token, 'POST', '/transactions', tx(a.cat('Lương').id))
    expect(await res.json()).toMatchObject({ error: { code: 'CATEGORY_TYPE_MISMATCH' } })
  })

  it('user B không đọc/sửa/xoá được giao dịch của A', async () => {
    const a = await registerUser('a@x.vn')
    const b = await registerUser('b@x.vn')
    const created = (await (await req(a.token, 'POST', '/transactions', tx(a.cat('Ăn uống').id))).json()) as {
      transaction: { id: string }
    }
    const id = created.transaction.id
    expect((await req(b.token, 'GET', `/transactions/${id}`)).status).toBe(404)
    expect((await req(b.token, 'PATCH', `/transactions/${id}`, { amount: 1 })).status).toBe(404)
    expect((await req(b.token, 'DELETE', `/transactions/${id}`)).status).toBe(404)
    const listB = (await (await req(b.token, 'GET', '/transactions')).json()) as { items: unknown[] }
    expect(listB.items).toHaveLength(0)
    expect((await req(a.token, 'DELETE', `/transactions/${id}`)).status).toBe(204)
  })

  it('PATCH đổi loại mà giữ danh mục cũ → lỗi khớp loại', async () => {
    const a = await registerUser('a@x.vn')
    const created = (await (await req(a.token, 'POST', '/transactions', tx(a.cat('Ăn uống').id))).json()) as {
      transaction: { id: string }
    }
    const res = await req(a.token, 'PATCH', `/transactions/${created.transaction.id}`, { type: 'income' })
    expect(res.status).toBe(400)
  })

  it('query sai định dạng → 400', async () => {
    const a = await registerUser('a@x.vn')
    expect((await req(a.token, 'GET', '/transactions?month=2026-13')).status).toBe(400)
    expect((await req(a.token, 'GET', '/transactions?limit=1000')).status).toBe(400)
  })
})
