import { beforeEach, describe, expect, it } from 'vitest'
import * as auth from '../src/server/services/auth'
import { ApiError } from '../src/server/errors'
import {
  hashToken,
  signAccessToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../src/server/services/tokens'
import { fakeRefreshTokenRepo, fakeUserRepo, makeFakeStore, TEST_SECRETS, type FakeStore } from './fakes'

let store: FakeStore
let deps: auth.AuthDeps

beforeEach(() => {
  store = makeFakeStore()
  deps = {
    users: fakeUserRepo(store),
    refreshTokens: fakeRefreshTokenRepo(store.refreshTokens),
    secrets: TEST_SECRETS,
  }
})

const input = { name: 'Minh', email: 'minh@example.com', password: 'matkhau123' }

async function expectApiError(p: Promise<unknown>, code: string) {
  const err = await p.catch((e: unknown) => e)
  expect(err).toBeInstanceOf(ApiError)
  expect((err as ApiError).code).toBe(code)
}

describe('tokens', () => {
  it('access token ký + xác thực được, sai secret thì invalid', async () => {
    const t = await signAccessToken('u1', TEST_SECRETS)
    expect(await verifyAccessToken(t, TEST_SECRETS)).toEqual({ ok: true, userId: 'u1' })
    expect(
      await verifyAccessToken(t, { ...TEST_SECRETS, accessSecret: 'x'.repeat(40) }),
    ).toEqual({ ok: false, reason: 'invalid' })
  })
  it('access token không dùng được như refresh token (audience khác)', async () => {
    const t = await signAccessToken('u1', TEST_SECRETS)
    expect((await verifyRefreshToken(t, { ...TEST_SECRETS, refreshSecret: TEST_SECRETS.accessSecret })).ok).toBe(false)
  })
})

describe('register / login', () => {
  it('đăng ký: hash mật khẩu, seed 13 danh mục, lưu hash refresh token', async () => {
    const res = await auth.register(deps, input)
    expect(res.user.email).toBe(input.email)
    expect(store.users[0]?.passwordHash).not.toBe(input.password)
    expect(store.categories).toHaveLength(13)
    expect(store.categories.filter((c) => c.isFallback)).toHaveLength(2)
    expect(store.refreshTokens[0]?.tokenHash).toBe(hashToken(res.refreshToken))
  })

  it('email trùng → 409 EMAIL_TAKEN', async () => {
    await auth.register(deps, input)
    await expectApiError(auth.register(deps, input), 'EMAIL_TAKEN')
  })

  it('đăng nhập đúng / sai mật khẩu / email không tồn tại', async () => {
    await auth.register(deps, input)
    const ok = await auth.login(deps, { email: input.email, password: input.password })
    expect(ok.accessToken).toBeTruthy()
    await expectApiError(auth.login(deps, { email: input.email, password: 'sai-mat-khau' }), 'INVALID_CREDENTIALS')
    await expectApiError(auth.login(deps, { email: 'khong@co.vn', password: 'x' }), 'INVALID_CREDENTIALS')
  })
})

describe('refresh xoay vòng', () => {
  it('cấp token mới, thu hồi token cũ', async () => {
    const first = await auth.register(deps, input)
    const next = await auth.refresh(deps, first.refreshToken)
    expect(next.refreshToken).not.toBe(first.refreshToken)
    const old = store.refreshTokens.find((r) => r.tokenHash === hashToken(first.refreshToken))
    expect(old?.revokedAt).toBeInstanceOf(Date)
    // token mới dùng tiếp được
    await expect(auth.refresh(deps, next.refreshToken)).resolves.toBeTruthy()
  })

  it('dùng lại token đã thu hồi → thu hồi mọi phiên của user', async () => {
    const first = await auth.register(deps, input)
    const second = await auth.refresh(deps, first.refreshToken)
    await expectApiError(auth.refresh(deps, first.refreshToken), 'REFRESH_REUSED')
    // token hợp lệ trước đó cũng bị vô hiệu
    await expectApiError(auth.refresh(deps, second.refreshToken), 'REFRESH_REUSED')
    expect(store.refreshTokens.every((r) => r.revokedAt)).toBe(true)
  })

  it('token rác / hết hạn → INVALID_REFRESH', async () => {
    await expectApiError(auth.refresh(deps, 'khong-phai-jwt-hop-le-chut-nao'), 'INVALID_REFRESH')
    const first = await auth.register(deps, input)
    const future = new Date(Date.now() + 31 * 24 * 3600 * 1000)
    await expectApiError(auth.refresh(deps, first.refreshToken, future), 'INVALID_REFRESH')
  })

  it('logout thu hồi refresh token', async () => {
    const first = await auth.register(deps, input)
    await auth.logout(deps, first.refreshToken)
    await expectApiError(auth.refresh(deps, first.refreshToken), 'REFRESH_REUSED')
  })
})
