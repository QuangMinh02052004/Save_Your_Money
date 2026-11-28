import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../src/server/app'
import { signAccessToken } from '../src/server/services/tokens'
import { fakeDeps, makeFakeStore, TEST_SECRETS, type FakeStore } from './fakes'

let store: FakeStore
let app: ReturnType<typeof createApp>

beforeEach(() => {
  store = makeFakeStore()
  app = createApp(fakeDeps(store))
})

const post = (path: string, body: unknown, token?: string) =>
  app.request(`/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  })

describe('auth routes', () => {
  it('register validate bằng zod dùng chung → 400 với thông báo tiếng Việt', async () => {
    const res = await post('/auth/register', { name: '', email: 'sai', password: '1' })
    expect(res.status).toBe(400)
    const body = (await res.json()) as { error: { code: string; message: string } }
    expect(body.error.code).toBe('VALIDATION')
    expect(body.error.message).toBe('Vui lòng nhập tên')
  })

  it('register → login → me', async () => {
    const reg = await post('/auth/register', { name: 'Minh', email: ' Minh@Example.com ', password: 'matkhau123' })
    expect(reg.status).toBe(201)
    expect(store.users[0]?.email).toBe('minh@example.com')

    const login = await post('/auth/login', { email: 'minh@example.com', password: 'matkhau123' })
    const { accessToken } = (await login.json()) as { accessToken: string }
    const me = await app.request('/api/auth/me', { headers: { Authorization: `Bearer ${accessToken}` } })
    expect(me.status).toBe(200)
    expect(await me.json()).toMatchObject({ user: { name: 'Minh' } })
  })

  it('route cần auth: thiếu token → 401 UNAUTHORIZED', async () => {
    const res = await app.request('/api/categories')
    expect(res.status).toBe(401)
    expect(await res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } })
  })
})

describe('categories routes', () => {
  async function registerUser(email: string) {
    const res = await post('/auth/register', { name: 'U', email, password: 'matkhau123' })
    return ((await res.json()) as { accessToken: string }).accessToken
  }

  it('chỉ thấy danh mục của chính mình', async () => {
    const a = await registerUser('a@x.vn')
    await registerUser('b@x.vn')
    const res = await app.request('/api/categories', { headers: { Authorization: `Bearer ${a}` } })
    const { items } = (await res.json()) as { items: unknown[] }
    expect(items).toHaveLength(13)
  })

  it('không xoá được danh mục fallback; không sửa được danh mục user khác', async () => {
    const a = await registerUser('a@x.vn')
    const b = await registerUser('b@x.vn')
    const bUser = store.users.find((u) => u.email === 'b@x.vn')!
    const fallbackA = store.categories.find((c) => c.isFallback && c.userId !== bUser.id)!
    const del = await app.request(`/api/categories/${fallbackA.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${a}` },
    })
    expect(del.status).toBe(409)

    const patch = await app.request(`/api/categories/${fallbackA.id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${b}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Hack' }),
    })
    expect(patch.status).toBe(404)
  })

  it('tên trùng (không phân biệt hoa thường) → 409', async () => {
    const a = await registerUser('a@x.vn')
    const res = await post('/categories', { name: 'ăn uống', type: 'expense', icon: 'coffee', color: '#112233' }, a)
    expect(res.status).toBe(409)
  })

  it('token ký bằng secret khác → 401', async () => {
    const forged = await signAccessToken('x', { ...TEST_SECRETS, accessSecret: 'z'.repeat(48) })
    const res = await app.request('/api/categories', { headers: { Authorization: `Bearer ${forged}` } })
    expect(res.status).toBe(401)
  })
})

describe('sortCategories', () => {
  it('mặc định theo thứ tự seed, tự tạo sau mặc định, fallback cuối; chi trước thu', async () => {
    const { sortCategories } = await import('../src/server/repositories/categories')
    const mk = (name: string, type: 'income' | 'expense', isDefault = true, isFallback = false) => ({
      id: name, name, type, icon: 'wallet' as const, color: '#000000', isDefault, isFallback,
    })
    const sorted = sortCategories([
      mk('Lương', 'income'),
      mk('Khác', 'expense', true, true),
      mk('Cà phê', 'expense', false),
      mk('Giải trí', 'expense'),
      mk('Ăn uống', 'expense'),
    ])
    expect(sorted.map((c) => c.name)).toEqual(['Ăn uống', 'Giải trí', 'Cà phê', 'Khác', 'Lương'])
  })
})
