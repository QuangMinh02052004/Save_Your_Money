import { exportPKCS8, generateKeyPair } from 'jose'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/server/app'
import { createFcmClient, fcmConfigFromEnv, type FcmClient } from '../src/server/services/fcm'
import { budgetAlertMessage, createPushNotifier } from '../src/server/services/notifier'
import { fakeDeps, makeFakeStore } from './fakes'

let privateKey: string

beforeAll(async () => {
  const { privateKey: pk } = await generateKeyPair('RS256', { extractable: true })
  // giống env thật: xuống dòng được lưu dạng "\n"
  privateKey = (await exportPKCS8(pk)).replace(/\n/g, '\\n')
})

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

describe('FCM HTTP v1 client', () => {
  it('đổi JWT service account lấy access token (cache) rồi gửi message', async () => {
    const calls: { url: string; body: string; auth: string | null }[] = []
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), body: String(init?.body), auth: new Headers(init?.headers).get('Authorization') })
      if (String(url).includes('oauth2')) return json(200, { access_token: 'ya29.test', expires_in: 3600 })
      return json(200, { name: 'projects/p/messages/1' })
    })
    const fcm = createFcmClient({ projectId: 'p', clientEmail: 'sa@p.iam.gserviceaccount.com', privateKey }, fetchMock as typeof fetch)

    expect(await fcm.send('device-token', { title: 'T', body: 'B', data: { route: '/budgets' } })).toBe('ok')
    expect(await fcm.send('device-token', { title: 'T2', body: 'B2' })).toBe('ok')

    const oauth = calls.filter((c) => c.url.includes('oauth2'))
    expect(oauth).toHaveLength(1) // token được cache
    expect(oauth[0]?.body).toContain('grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer')
    const send = calls.find((c) => c.url.includes('/v1/projects/p/messages:send'))!
    expect(send.auth).toBe('Bearer ya29.test')
    expect(JSON.parse(send.body)).toMatchObject({
      message: { token: 'device-token', notification: { title: 'T', body: 'B' }, data: { route: '/budgets' } },
    })
  })

  it('token thiết bị không còn hợp lệ → invalid-token', async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) =>
      String(url).includes('oauth2')
        ? json(200, { access_token: 'x', expires_in: 3600 })
        : json(404, { error: { status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } }),
    )
    const fcm = createFcmClient({ projectId: 'p', clientEmail: 'a@b', privateKey }, fetchMock as typeof fetch)
    expect(await fcm.send('old', { title: 't', body: 'b' })).toBe('invalid-token')
  })

  it('chỉ bật khi đủ 3 biến môi trường', () => {
    expect(fcmConfigFromEnv({ FCM_PROJECT_ID: 'p', FCM_CLIENT_EMAIL: 'e' })).toBeNull()
    expect(fcmConfigFromEnv({ FCM_PROJECT_ID: 'p', FCM_CLIENT_EMAIL: 'e', FCM_PRIVATE_KEY: 'k' })).not.toBeNull()
  })
})

describe('budgetAlertMessage', () => {
  it('nội dung tiếng Việt, mở màn Ngân sách', () => {
    const m = budgetAlertMessage({ budgetId: 'b', categoryId: 'c', month: '2026-11', level: 100, spent: 1_200_000, limit: 1_000_000 }, 'Ăn uống')
    expect(m.title).toBe('⚠️ Vượt ngân sách Ăn uống')
    expect(m.body).toContain('1.200.000 ₫ / 1.000.000 ₫ (120%)')
    expect(m.data).toMatchObject({ route: '/budgets' })
  })
})

describe('push khi vượt ngân sách (end-to-end qua API)', () => {
  it('gửi push tới token của user; token hỏng → tự xoá', async () => {
    const store = makeFakeStore()
    const sent: { token: string; title: string }[] = []
    let respond: 'ok' | 'invalid-token' = 'ok'
    const fakeFcm: FcmClient = {
      accessToken: async () => 'x',
      send: async (token, msg) => {
        sent.push({ token, title: msg.title })
        return respond
      },
    }
    const notifier = createPushNotifier(fakeFcm)
    const app = createApp({ ...fakeDeps(store), notifier: () => notifier })

    const reg = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'U', email: 'u@x.vn', password: 'matkhau123' }),
    })
    const { accessToken, user } = (await reg.json()) as { accessToken: string; user: { id: string } }
    const call = (method: string, path: string, body?: unknown) =>
      app.request(`/api${path}`, {
        method,
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    const catId = store.categories.find((c) => c.userId === user.id && c.name === 'Ăn uống')!.id

    await call('PATCH', '/settings', { fcmToken: 'device-1' })
    await call('POST', '/budgets', { categoryId: catId, month: '2026-11', limitAmount: 100_000 })
    await call('POST', '/transactions', { amount: 150_000, type: 'expense', categoryId: catId, occurredAt: '2026-11-10T05:00:00Z' })

    expect(sent).toEqual([{ token: 'device-1', title: '⚠️ Vượt ngân sách Ăn uống' }])

    // thông báo thử: token hỏng → 409 và token bị xoá
    respond = 'invalid-token'
    expect((await call('POST', '/settings/push-test')).status).toBe(409)
    expect(await (await call('GET', '/settings')).json()).toMatchObject({ hasPushToken: false })
  })

  it('chưa cấu hình FCM → push-test 503', async () => {
    const store = makeFakeStore()
    const app = createApp(fakeDeps(store))
    const reg = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'U', email: 'u@x.vn', password: 'matkhau123' }),
    })
    const { accessToken } = (await reg.json()) as { accessToken: string }
    const res = await app.request('/api/settings/push-test', { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } })
    expect(res.status).toBe(503)
  })
})
