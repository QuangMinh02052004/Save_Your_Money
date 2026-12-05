import { importJWK, SignJWT } from 'jose'
import type { PushMessage, SendResult } from './fcm.js'

/**
 * Web Push (thông báo cho web app / iPhone "Thêm vào MH chính", iOS 16.4+).
 * - Mã hoá nội dung: RFC 8291 (aes128gcm, RFC 8188), dùng Web Crypto có sẵn trong Node.
 * - Xác thực máy chủ: VAPID (RFC 8292), JWT ES256 ký bằng jose.
 * Không cần thư viện web-push.
 */
export type VapidConfig = {
  /** Khoá công khai P-256 dạng điểm không nén 65 byte, base64url */
  publicKey: string
  /** Khoá bí mật P-256 (32 byte "d"), base64url */
  privateKey: string
  /** mailto:… hoặc https://… — Apple bắt buộc có */
  subject: string
}

export type WebPushSubscription = { endpoint: string; p256dh: string; auth: string }

type Bytes = Uint8Array<ArrayBuffer>

const subtle = globalThis.crypto.subtle
const enc = new TextEncoder()

export const b64u = {
  encode: (b: Uint8Array) => Buffer.from(b).toString('base64url'),
  decode: (s: string): Bytes => new Uint8Array(Buffer.from(s, 'base64url')),
}

const concat = (...parts: Uint8Array[]): Bytes => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let i = 0
  for (const p of parts) {
    out.set(p, i)
    i += p.length
  }
  return out
}

async function hkdf(salt: Bytes, ikm: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8))
}

/** Điểm không nén 65 byte (0x04‖x‖y) → JWK để Web Crypto nhập được cả khoá bí mật */
function jwkFromRaw(publicKey: Bytes, d?: Bytes): JsonWebKey {
  if (publicKey.length !== 65 || publicKey[0] !== 4) throw new Error('Khoá P-256 không hợp lệ')
  return {
    kty: 'EC',
    crv: 'P-256',
    x: b64u.encode(publicKey.subarray(1, 33)),
    y: b64u.encode(publicKey.subarray(33, 65)),
    ...(d && { d: b64u.encode(d) }),
  }
}

const RECORD_SIZE = 4096

/**
 * Mã hoá payload cho 1 subscription (một record duy nhất).
 * `testing` chỉ dùng trong unit test để tái tạo đúng ví dụ của RFC 8291.
 */
export async function encryptPayload(
  plaintext: Uint8Array,
  sub: Pick<WebPushSubscription, 'p256dh' | 'auth'>,
  testing?: { salt: Bytes; senderPublicKey: Bytes; senderPrivateKey: Bytes },
): Promise<Bytes> {
  const uaPublic = b64u.decode(sub.p256dh)
  const authSecret = b64u.decode(sub.auth)
  const ecdh = { name: 'ECDH', namedCurve: 'P-256' } as const

  // Cặp khoá tạm của máy chủ (mỗi tin một cặp mới)
  let asPublic: Bytes
  let asPrivate: CryptoKey
  if (testing) {
    asPublic = testing.senderPublicKey
    asPrivate = await subtle.importKey('jwk', jwkFromRaw(asPublic, testing.senderPrivateKey), ecdh, false, ['deriveBits'])
  } else {
    const pair = (await subtle.generateKey(ecdh, true, ['deriveBits'])) as CryptoKeyPair
    asPublic = new Uint8Array(await subtle.exportKey('raw', pair.publicKey))
    asPrivate = pair.privateKey
  }

  const uaKey = await subtle.importKey('raw', uaPublic, ecdh, false, [])
  const ecdhSecret = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: uaKey }, asPrivate, 256))

  const keyInfo = concat(enc.encode('WebPush: info\0'), uaPublic, asPublic)
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32)

  const salt = testing?.salt ?? globalThis.crypto.getRandomValues(new Uint8Array(16))
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12)

  // 0x02 = dấu kết thúc record cuối, không đệm thêm
  const padded = concat(plaintext, new Uint8Array([2]))
  if (padded.length + 16 > RECORD_SIZE) throw new Error('Nội dung thông báo quá dài')
  const aesKey = await subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  const ciphertext = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aesKey, padded))

  const header = new Uint8Array(21)
  header.set(salt, 0)
  new DataView(header.buffer).setUint32(16, RECORD_SIZE)
  header[20] = asPublic.length
  return concat(header, asPublic, ciphertext)
}

export function createWebPushClient(config: VapidConfig, fetchImpl: typeof fetch = fetch) {
  const publicBytes = b64u.decode(config.publicKey)
  const signingKey = importJWK(jwkFromRaw(publicBytes, b64u.decode(config.privateKey)), 'ES256')
  /** JWT theo từng push service (aud = origin của endpoint), dùng lại ~11 giờ */
  const jwtCache = new Map<string, { jwt: string; expiresAt: number }>()

  async function vapidHeader(endpoint: string): Promise<string> {
    const aud = new URL(endpoint).origin
    let entry = jwtCache.get(aud)
    if (!entry || entry.expiresAt < Date.now() + 60 * 60_000) {
      const exp = Math.floor(Date.now() / 1000) + 12 * 3600 // tối đa 24h theo RFC 8292
      const jwt = await new SignJWT({})
        .setProtectedHeader({ typ: 'JWT', alg: 'ES256' })
        .setAudience(aud)
        .setSubject(config.subject)
        .setExpirationTime(exp)
        .sign(await signingKey)
      entry = { jwt, expiresAt: exp * 1000 }
      jwtCache.set(aud, entry)
    }
    return `vapid t=${entry.jwt}, k=${config.publicKey}`
  }

  async function send(
    sub: WebPushSubscription,
    msg: PushMessage & { tag?: string },
    opts: { ttl?: number; urgency?: 'normal' | 'high' } = {},
  ): Promise<SendResult> {
    try {
      const body = await encryptPayload(enc.encode(JSON.stringify(msg)), sub)
      const res = await fetchImpl(sub.endpoint, {
        method: 'POST',
        headers: {
          Authorization: await vapidHeader(sub.endpoint),
          'Content-Encoding': 'aes128gcm',
          'Content-Type': 'application/octet-stream',
          TTL: String(opts.ttl ?? 24 * 3600),
          Urgency: opts.urgency ?? 'normal',
        },
        body,
      })
      if (res.ok) return 'ok'
      // 404/410: người dùng tắt thông báo / gỡ app → xoá subscription
      if (res.status === 404 || res.status === 410) return 'invalid-token'
      console.warn('web push failed', res.status, await res.text().catch(() => ''))
      return 'error'
    } catch (err) {
      console.warn('web push error', err)
      return 'error'
    }
  }

  return { send, publicKey: config.publicKey, vapidHeader }
}

export type WebPushClient = ReturnType<typeof createWebPushClient>

export function vapidConfigFromEnv(env: {
  VAPID_PUBLIC_KEY?: string | undefined
  VAPID_PRIVATE_KEY?: string | undefined
  VAPID_SUBJECT?: string | undefined
}): VapidConfig | null {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return null
  return {
    publicKey: env.VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY,
    subject: env.VAPID_SUBJECT || 'https://so-tiet-kiem-ochre.vercel.app',
  }
}
