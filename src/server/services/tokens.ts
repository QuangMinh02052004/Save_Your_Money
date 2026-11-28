import { createHash, randomUUID } from 'node:crypto'
import { errors, jwtVerify, SignJWT } from 'jose'

export const ACCESS_TTL_SECONDS = 15 * 60
export const REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60

const ISSUER = 'so-tiet-kiem'
const AUDIENCE_ACCESS = 'stk:access'
const AUDIENCE_REFRESH = 'stk:refresh'

const enc = new TextEncoder()
const key = (secret: string) => enc.encode(secret)

export type TokenSecrets = { accessSecret: string; refreshSecret: string }

export async function signAccessToken(userId: string, secrets: TokenSecrets): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE_ACCESS)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL_SECONDS}s`)
    .sign(key(secrets.accessSecret))
}

export async function signRefreshToken(
  userId: string,
  secrets: TokenSecrets,
): Promise<{ token: string; expiresAt: Date }> {
  const expiresAt = new Date(Date.now() + REFRESH_TTL_SECONDS * 1000)
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(userId)
    .setJti(randomUUID()) // đảm bảo mỗi token khác nhau dù cùng giây
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE_REFRESH)
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(key(secrets.refreshSecret))
  return { token, expiresAt }
}

export type VerifyResult = { ok: true; userId: string } | { ok: false; reason: 'expired' | 'invalid' }

async function verify(token: string, secret: string, audience: string): Promise<VerifyResult> {
  try {
    const { payload } = await jwtVerify(token, key(secret), {
      issuer: ISSUER,
      audience,
      algorithms: ['HS256'],
    })
    if (typeof payload.sub !== 'string') return { ok: false, reason: 'invalid' }
    return { ok: true, userId: payload.sub }
  } catch (err) {
    return { ok: false, reason: err instanceof errors.JWTExpired ? 'expired' : 'invalid' }
  }
}

export const verifyAccessToken = (token: string, secrets: TokenSecrets) =>
  verify(token, secrets.accessSecret, AUDIENCE_ACCESS)

export const verifyRefreshToken = (token: string, secrets: TokenSecrets) =>
  verify(token, secrets.refreshSecret, AUDIENCE_REFRESH)

/** Chỉ lưu hash trong DB — lộ DB cũng không dùng được token. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
