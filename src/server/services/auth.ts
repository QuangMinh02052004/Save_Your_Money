import type { AuthResponse, AuthTokens, LoginInput, PublicUser, RegisterInput } from '../../lib/schemas/auth.js'
import { ApiError } from '../errors.js'
import type { RefreshTokenRepo, UserRepo, UserRow } from '../repositories/types.js'
import { burnPasswordCheck, hashPassword, verifyPassword } from './password.js'
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  type TokenSecrets,
} from './tokens.js'

export type AuthDeps = {
  users: UserRepo
  refreshTokens: RefreshTokenRepo
  secrets: TokenSecrets
}

export const toPublicUser = (u: UserRow): PublicUser => ({
  id: u.id,
  email: u.email,
  name: u.name,
  createdAt: u.createdAt.toISOString(),
})

const invalidRefresh = () => new ApiError(401, 'INVALID_REFRESH', 'Phiên đăng nhập đã hết hạn')

async function issueTokens(deps: AuthDeps, userId: string): Promise<AuthTokens & { refreshHash: string; expiresAt: Date }> {
  const accessToken = await signAccessToken(userId, deps.secrets)
  const { token: refreshToken, expiresAt } = await signRefreshToken(userId, deps.secrets)
  return { accessToken, refreshToken, refreshHash: hashToken(refreshToken), expiresAt }
}

export async function register(deps: AuthDeps, input: RegisterInput): Promise<AuthResponse> {
  if (await deps.users.findByEmail(input.email)) {
    throw new ApiError(409, 'EMAIL_TAKEN', 'Email đã được sử dụng')
  }
  const user = await deps.users.createWithDefaults({
    email: input.email,
    name: input.name,
    passwordHash: await hashPassword(input.password),
  })
  const t = await issueTokens(deps, user.id)
  await deps.refreshTokens.insert({ userId: user.id, tokenHash: t.refreshHash, expiresAt: t.expiresAt })
  return { accessToken: t.accessToken, refreshToken: t.refreshToken, user: toPublicUser(user) }
}

export async function login(deps: AuthDeps, input: LoginInput): Promise<AuthResponse> {
  const user = await deps.users.findByEmail(input.email)
  const ok = user
    ? await verifyPassword(input.password, user.passwordHash)
    : await burnPasswordCheck(input.password)
  if (!user || !ok) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng')
  }
  const t = await issueTokens(deps, user.id)
  await deps.refreshTokens.insert({ userId: user.id, tokenHash: t.refreshHash, expiresAt: t.expiresAt })
  return { accessToken: t.accessToken, refreshToken: t.refreshToken, user: toPublicUser(user) }
}

/**
 * Xoay vòng refresh token:
 * - Chữ ký/hạn sai → 401.
 * - Token không có trong DB → 401.
 * - Token đã bị thu hồi mà vẫn được dùng → coi như bị đánh cắp: thu hồi TẤT CẢ phiên của user.
 * - Hợp lệ → thu hồi token cũ, cấp cặp token mới (nguyên tử).
 */
export async function refresh(deps: AuthDeps, refreshToken: string, now = new Date()): Promise<AuthTokens> {
  const verified = await verifyRefreshToken(refreshToken, deps.secrets)
  if (!verified.ok) throw invalidRefresh()

  const row = await deps.refreshTokens.findByHash(hashToken(refreshToken))
  if (!row || row.userId !== verified.userId) throw invalidRefresh()

  if (row.revokedAt) {
    await deps.refreshTokens.revokeAllForUser(row.userId)
    throw new ApiError(401, 'REFRESH_REUSED', 'Phiên đăng nhập không còn hợp lệ, vui lòng đăng nhập lại')
  }
  if (row.expiresAt <= now) throw invalidRefresh()

  const t = await issueTokens(deps, row.userId)
  const rotated = await deps.refreshTokens.rotate(row.id, {
    userId: row.userId,
    tokenHash: t.refreshHash,
    expiresAt: t.expiresAt,
  })
  if (!rotated) {
    // Một request khác vừa xoay token này → coi như dùng lại.
    await deps.refreshTokens.revokeAllForUser(row.userId)
    throw new ApiError(401, 'REFRESH_REUSED', 'Phiên đăng nhập không còn hợp lệ, vui lòng đăng nhập lại')
  }
  return { accessToken: t.accessToken, refreshToken: t.refreshToken }
}

export async function logout(deps: AuthDeps, refreshToken: string): Promise<void> {
  await deps.refreshTokens.revoke(hashToken(refreshToken))
}
