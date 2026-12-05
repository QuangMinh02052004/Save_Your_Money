import { exportPKCS8, generateKeyPair } from 'jose'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/server/app'
import { createFcmClient, fcmConfigFromEnv, type FcmClient } from '../src/server/services/fcm'
import { budgetAlertMessage, createPushNotifier } from '../src/server/services/notifier'
import { fakeDeps, fakeSettingsRepo, makeFakeStore } from './fakes'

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
    const notifier = createPushNotifier({ fcm: fakeFcm })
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

describe('Web Push (iPhone / trình duyệt) qua API', () => {
  const SUB = {
    endpoint: 'https://web.push.apple.com/QGm8iPhone',
    keys: {
      p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
      auth: 'BTBZMqHH6r4Tts7J_aSIgg',
    },
  }

  async function setup(opts: { now?: Date; cronSecret?: string | null } = {}) {
    const store = makeFakeStore()
    const sent: { endpoint: string; title: string; route?: string }[] = []
    let respond: 'ok' | 'invalid-token' = 'ok'
    const fakeWeb = {
      publicKey: 'BPUBLIC',
      vapidHeader: async () => 'vapid',
      send: async (sub: { endpoint: string }, msg: { title: string; data?: Record<string, string> }) => {
        sent.push({ endpoint: sub.endpoint, title: msg.title, route: msg.data?.route })
        return respond
      },
    }
    const notifier = createPushNotifier({ web: fakeWeb })
    const base = fakeDeps(store)
    const settings = fakeSettingsRepo(store, () => opts.now ?? new Date())
    const repos = { ...base.repos!(), settings }
    const app = createApp({
      ...base,
      repos: () => repos,
      notifier: () => notifier,
      cronSecret: () => (opts.cronSecret === undefined ? 'cron-secret-0123456789' : opts.cronSecret),
    })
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
    const cron = (secret = 'cron-secret-0123456789') =>
      app.request('/api/cron/daily-reminder', { method: 'POST', headers: { Authorization: `Bearer ${secret}` } })
    return { store, sent, app, call, cron, user, setRespond: (r: typeof respond) => (respond = r) }
  }

  it('đăng ký iPhone → nhận cảnh báo ngân sách; subscription hết hạn tự bị xoá', async () => {
    const { store, sent, call, user, setRespond } = await setup()
    expect(await (await call('GET', '/push/web')).json()).toEqual({ publicKey: 'BPUBLIC', devices: 0 })
    expect((await call('PUT', '/push/web', SUB)).status).toBe(204)
    expect((await call('PUT', '/push/web', SUB)).status).toBe(204) // gọi lại không tạo bản trùng
    expect(await (await call('GET', '/push/web')).json()).toEqual({ publicKey: 'BPUBLIC', devices: 1 })

    const catId = store.categories.find((c) => c.userId === user.id && c.name === 'Ăn uống')!.id
    await call('POST', '/budgets', { categoryId: catId, month: '2026-11', limitAmount: 100_000 })
    await call('POST', '/transactions', { amount: 85_000, type: 'expense', categoryId: catId, occurredAt: '2026-11-10T05:00:00Z' })
    expect(sent).toEqual([{ endpoint: SUB.endpoint, title: 'Sắp hết ngân sách Ăn uống', route: '/budgets' }])

    expect((await call('POST', '/settings/push-test')).status).toBe(200)
    setRespond('invalid-token')
    expect((await call('POST', '/settings/push-test')).status).toBe(409)
    expect(store.pushSubscriptions).toHaveLength(0)
  })

  it('chỉ nhận endpoint của push service thật', async () => {
    const { call } = await setup()
    for (const endpoint of ['http://web.push.apple.com/x', 'https://evil.example/push', 'https://169.254.169.254/x']) {
      expect((await call('PUT', '/push/web', { ...SUB, endpoint })).status).toBe(400)
    }
    expect((await call('PUT', '/push/web', { ...SUB, endpoint: 'https://fcm.googleapis.com/fcm/send/abc' })).status).toBe(204)
  })

  it('tắt thông báo trên máy → gỡ subscription', async () => {
    const { store, call } = await setup()
    await call('PUT', '/push/web', SUB)
    expect((await call('DELETE', '/push/web', { endpoint: SUB.endpoint })).status).toBe(204)
    expect(store.pushSubscriptions).toHaveLength(0)
  })

  it('cron nhắc ghi chi tiêu: đúng giờ, 1 lần/ngày, bỏ qua nếu hôm nay đã ghi', async () => {
    // 21:05 giờ Việt Nam
    const { sent, call, cron, store, user } = await setup({ now: new Date('2026-12-05T14:05:00Z') })
    await call('PATCH', '/settings', { notifyTime: '21:00' })
    await call('PUT', '/push/web', SUB)

    expect((await cron('sai-khoa-0123456789xx')).status).toBe(401)
    expect(await (await cron()).json()).toEqual({ due: 1, sent: 1 })
    expect(sent.at(-1)).toMatchObject({ endpoint: SUB.endpoint, route: '/?add=1' })
    expect(await (await cron()).json()).toEqual({ due: 0, sent: 0 }) // không gửi lần 2

    // user khác đã ghi giao dịch hôm nay → không nhắc
    const other = await setup({ now: new Date('2026-12-05T14:05:00Z') })
    await other.call('PUT', '/push/web', SUB)
    await other.call('PATCH', '/settings', { notifyTime: '21:00' })
    const catId = other.store.categories.find((c) => c.name === 'Ăn uống')!.id
    await other.call('POST', '/transactions', { amount: 10_000, type: 'expense', categoryId: catId, occurredAt: '2026-12-05T02:00:00Z' })
    expect(await (await other.cron()).json()).toEqual({ due: 0, sent: 0 })
    expect(store.pushSubscriptions[0]?.userId).toBe(user.id)
  })

  it('cron: chưa tới giờ / tắt nhắc → không gửi; chưa cấu hình CRON_SECRET → 503', async () => {
    const early = await setup({ now: new Date('2026-12-05T13:00:00Z') }) // 20:00 VN
    await early.call('PATCH', '/settings', { notifyTime: '21:00' })
    await early.call('PUT', '/push/web', SUB)
    expect(await (await early.cron()).json()).toEqual({ due: 0, sent: 0 })

    const off = await setup({ now: new Date('2026-12-05T14:05:00Z') })
    await off.call('PATCH', '/settings', { notifyTime: null })
    await off.call('PUT', '/push/web', SUB)
    expect(await (await off.cron()).json()).toEqual({ due: 0, sent: 0 })

    const disabled = await setup({ cronSecret: null })
    expect((await disabled.cron()).status).toBe(503)
  })
})
