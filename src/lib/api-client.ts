import type { TokenStorage } from '@/lib/auth'
import { vi } from '@/lib/i18n/vi'
import type { AuthTokens } from '@/lib/schemas/auth'

const RAW_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api'
export const API_BASE_URL = RAW_BASE.replace(/\/$/, '')

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message)
    this.name = 'ApiClientError'
  }
}

type Query = Record<string, string | number | boolean | undefined | null>

export type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown
  query?: Query
  /** false = không gắn token / không refresh (dùng cho /auth/*) */
  auth?: boolean
  /** Trả về Response thô (tải file) */
  raw?: boolean
}

export function buildUrl(path: string, query?: Query, base = API_BASE_URL): string {
  const url = `${base}${path.startsWith('/') ? path : `/${path}`}`
  if (!query) return url
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v))
  }
  const qs = params.toString()
  return qs ? `${url}?${qs}` : url
}

async function parseError(res: Response): Promise<ApiClientError> {
  try {
    const body = (await res.json()) as {
      error?: { code?: string; message?: string; details?: unknown }
    }
    return new ApiClientError(
      res.status,
      body.error?.code ?? 'UNKNOWN',
      body.error?.message ?? vi.common.errorGeneric,
      body.error?.details,
    )
  } catch {
    return new ApiClientError(res.status, 'UNKNOWN', vi.common.errorGeneric)
  }
}

// ---------------------------------------------------------------------------
// Cấu hình: storage + callback khi phiên hết hạn hẳn (refresh thất bại)
// ---------------------------------------------------------------------------
type ClientConfig = {
  storage: TokenStorage | null
  onAuthFailure: () => void
  fetch: typeof fetch
}

const config: ClientConfig = {
  storage: null,
  onAuthFailure: () => {},
  fetch: (...args) => fetch(...args),
}

export function configureApiClient(partial: Partial<ClientConfig>) {
  Object.assign(config, partial)
}

type RefreshOutcome = 'ok' | 'invalid' | 'network'
let refreshInFlight: Promise<RefreshOutcome> | null = null

/**
 * Single-flight: nhiều request cùng nhận 401 chỉ gọi /auth/refresh MỘT lần.
 * Nếu tab khác đã refresh (token trong storage khác token đã dùng) → dùng luôn token mới.
 */
function refreshTokens(usedRefreshToken: string): Promise<RefreshOutcome> {
  refreshInFlight ??= (async (): Promise<RefreshOutcome> => {
    const storage = config.storage
    if (!storage) return 'invalid'
    const current = await storage.get({ fresh: true })
    if (!current) return 'invalid'
    if (current.refreshToken !== usedRefreshToken) return 'ok'

    let res: Response
    try {
      res = await config.fetch(buildUrl('/auth/refresh'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      })
    } catch {
      return 'network'
    }
    if (res.status >= 500) return 'network'
    if (!res.ok) {
      await storage.clear()
      return 'invalid'
    }
    await storage.set((await res.json()) as AuthTokens)
    return 'ok'
  })().finally(() => {
    refreshInFlight = null
  })
  return refreshInFlight
}

async function send(path: string, options: RequestOptions, token: string | null) {
  const { body, query, headers, auth: _auth, raw: _raw, ...init } = options
  const isForm = body instanceof FormData
  try {
    return await config.fetch(buildUrl(path, query), {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    })
  } catch {
    throw new ApiClientError(0, 'NETWORK', vi.common.networkError)
  }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const useAuth = options.auth !== false
  const tokens = useAuth ? await config.storage?.get() : null
  let res = await send(path, options, tokens?.accessToken ?? null)

  if (res.status === 401 && useAuth && tokens) {
    const outcome = await refreshTokens(tokens.refreshToken)
    if (outcome === 'network') throw new ApiClientError(0, 'NETWORK', vi.common.networkError)
    if (outcome === 'invalid') {
      config.onAuthFailure()
      throw await parseError(res)
    }
    const next = await config.storage?.get()
    res = await send(path, options, next?.accessToken ?? null)
    if (res.status === 401) {
      await config.storage?.clear()
      config.onAuthFailure()
    }
  }

  if (!res.ok) throw await parseError(res)
  if (options.raw) return res as T
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

export const api = {
  get: <T>(path: string, opts?: RequestOptions) => apiRequest<T>(path, { ...opts, method: 'GET' }),
  post: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    apiRequest<T>(path, { ...opts, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    apiRequest<T>(path, { ...opts, method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    apiRequest<T>(path, { ...opts, method: 'PATCH', body }),
  delete: <T>(path: string, opts?: RequestOptions) =>
    apiRequest<T>(path, { ...opts, method: 'DELETE' }),
}
