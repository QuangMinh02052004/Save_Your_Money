import { decodeProtectedHeader, importJWK, jwtVerify } from 'jose'
import { describe, expect, it, vi } from 'vitest'
import { b64u, createWebPushClient, encryptPayload, vapidConfigFromEnv } from '../src/server/services/webpush'

/** Ví dụ ở RFC 8291 mục 5 / phụ lục A */
const RFC = {
  plaintext: 'When I grow up, I want to be a watermelon',
  asPrivate: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  asPublic: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  uaPublic: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  body:
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27ml' +
    'mlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPT' +
    'pK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
}

describe('Web Push — mã hoá aes128gcm (RFC 8291)', () => {
  it('khớp từng byte với ví dụ trong RFC', async () => {
    const body = await encryptPayload(
      new TextEncoder().encode(RFC.plaintext),
      { p256dh: RFC.uaPublic, auth: RFC.auth },
      { salt: b64u.decode(RFC.salt), senderPublicKey: b64u.decode(RFC.asPublic), senderPrivateKey: b64u.decode(RFC.asPrivate) },
    )
    expect(b64u.encode(body)).toBe(RFC.body)
  })

  it('mỗi lần gửi dùng salt + khoá tạm mới', async () => {
    const sub = { p256dh: RFC.uaPublic, auth: RFC.auth }
    const a = await encryptPayload(new TextEncoder().encode('x'), sub)
    const b = await encryptPayload(new TextEncoder().encode('x'), sub)
    expect(b64u.encode(a.subarray(0, 16))).not.toBe(b64u.encode(b.subarray(0, 16)))
    expect(a.length).toBe(86 + 1 + 1 + 16) // header + nội dung + 0x02 + tag GCM
  })
})

describe('Web Push — gửi tới push service', () => {
  const vapid = { publicKey: RFC.asPublic, privateKey: RFC.asPrivate, subject: 'https://app.example' }
  const sub = { endpoint: 'https://web.push.apple.com/QGm8abc', p256dh: RFC.uaPublic, auth: RFC.auth }

  it('kèm VAPID JWT hợp lệ (aud = origin endpoint) và header aes128gcm', async () => {
    const calls: { url: string; headers: Headers }[] = []
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), headers: new Headers(init?.headers) })
      return new Response(null, { status: 201 })
    })
    const client = createWebPushClient(vapid, fetchMock as typeof fetch)
    expect(await client.send(sub, { title: 'T', body: 'B', data: { route: '/budgets' } })).toBe('ok')
    expect(await client.send(sub, { title: 'T2', body: 'B2' })).toBe('ok')

    const h = calls[0]!.headers
    expect(calls[0]!.url).toBe(sub.endpoint)
    expect(h.get('Content-Encoding')).toBe('aes128gcm')
    expect(h.get('TTL')).toBe('86400')
    const m = /^vapid t=([^,]+), k=(.+)$/.exec(h.get('Authorization') ?? '')
    expect(m?.[2]).toBe(RFC.asPublic)
    expect(decodeProtectedHeader(m![1]!)).toMatchObject({ alg: 'ES256', typ: 'JWT' })

    const raw = b64u.decode(RFC.asPublic)
    const pub = await importJWK(
      { kty: 'EC', crv: 'P-256', x: b64u.encode(raw.subarray(1, 33)), y: b64u.encode(raw.subarray(33)) },
      'ES256',
    )
    const { payload } = await jwtVerify(m![1]!, pub)
    expect(payload).toMatchObject({ aud: 'https://web.push.apple.com', sub: 'https://app.example' })
    expect(payload.exp! - Date.now() / 1000).toBeLessThanOrEqual(24 * 3600)
    // JWT được dùng lại cho cùng push service
    expect(calls[1]!.headers.get('Authorization')).toBe(h.get('Authorization'))
  })

  it('404 / 410 → invalid-token (xoá subscription), lỗi khác → error', async () => {
    const respond = (status: number) =>
      createWebPushClient(vapid, (async () => new Response('x', { status })) as typeof fetch)
    expect(await respond(410).send(sub, { title: 't', body: 'b' })).toBe('invalid-token')
    expect(await respond(404).send(sub, { title: 't', body: 'b' })).toBe('invalid-token')
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(await respond(403).send(sub, { title: 't', body: 'b' })).toBe('error')
  })

  it('chỉ bật khi có đủ cặp khoá VAPID', () => {
    expect(vapidConfigFromEnv({ VAPID_PUBLIC_KEY: 'a' })).toBeNull()
    expect(vapidConfigFromEnv({ VAPID_PUBLIC_KEY: 'a', VAPID_PRIVATE_KEY: 'b' })?.subject).toMatch(/^https:\/\//)
  })
})
