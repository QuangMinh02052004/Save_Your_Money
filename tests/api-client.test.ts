import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiClientError, buildUrl, configureApiClient } from '@/lib/api-client'
import { createMemoryBackend, createTokenStorage, type TokenStorage } from '@/lib/auth'

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

let storage: TokenStorage
let onAuthFailure: ReturnType<typeof vi.fn<() => void>>

beforeEach(async () => {
  storage = createTokenStorage(createMemoryBackend())
  await storage.set({ accessToken: 'old-access', refreshToken: 'old-refresh' })
  onAuthFailure = vi.fn<() => void>()
})

describe('buildUrl', () => {
  it('bỏ tham số rỗng', () => {
    expect(buildUrl('/tx', { a: 1, b: '', c: undefined, d: null, e: false }, '/api')).toBe('/api/tx?a=1&e=false')
  })
})

describe('interceptor 401 → refresh', () => {
  it('gắn Bearer, refresh 1 lần cho nhiều request song song, rồi gửi lại', async () => {
    let refreshCalls = 0
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url)
      const authz = new Headers(init?.headers).get('Authorization')
      if (u.endsWith('/auth/refresh')) {
        refreshCalls++
        return json(200, { accessToken: 'new-access', refreshToken: 'new-refresh' })
      }
      return authz === 'Bearer new-access' ? json(200, { ok: u }) : json(401, { error: { code: 'TOKEN_EXPIRED' } })
    })
    configureApiClient({ storage, onAuthFailure, fetch: fetchMock as typeof fetch })

    const [a, b, c] = await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')])
    expect([a, b, c]).toHaveLength(3)
    expect(refreshCalls).toBe(1)
    expect(await storage.get()).toEqual({ accessToken: 'new-access', refreshToken: 'new-refresh' })
    expect(onAuthFailure).not.toHaveBeenCalled()
  })

  it('refresh thất bại → xoá token + gọi onAuthFailure', async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) =>
      String(url).endsWith('/auth/refresh')
        ? json(401, { error: { code: 'INVALID_REFRESH', message: 'hết hạn' } })
        : json(401, { error: { code: 'TOKEN_EXPIRED', message: 'hết hạn' } }),
    )
    configureApiClient({ storage, onAuthFailure, fetch: fetchMock as typeof fetch })

    await expect(api.get('/a')).rejects.toBeInstanceOf(ApiClientError)
    expect(await storage.get()).toBeNull()
    expect(onAuthFailure).toHaveBeenCalledOnce()
  })

  it('lỗi mạng khi refresh → KHÔNG đăng xuất', async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      if (String(url).endsWith('/auth/refresh')) throw new TypeError('offline')
      return json(401, { error: { code: 'TOKEN_EXPIRED' } })
    })
    configureApiClient({ storage, onAuthFailure, fetch: fetchMock as typeof fetch })

    await expect(api.get('/a')).rejects.toMatchObject({ code: 'NETWORK' })
    expect(await storage.get()).not.toBeNull()
    expect(onAuthFailure).not.toHaveBeenCalled()
  })

  it('request auth:false không gắn token', async () => {
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) =>
      json(200, { authz: new Headers(init?.headers).get('Authorization') }),
    )
    configureApiClient({ storage, onAuthFailure, fetch: fetchMock as typeof fetch })
    expect(await api.post('/auth/login', {}, { auth: false })).toEqual({ authz: null })
  })
})
