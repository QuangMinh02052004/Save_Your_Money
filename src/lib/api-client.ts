import { vi } from '@/lib/i18n/vi'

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

/**
 * Fetch wrapper dùng chung. P2 bổ sung: gắn Bearer token + interceptor 401 → refresh.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, query, headers, ...init } = options
  let res: Response
  try {
    res = await fetch(buildUrl(path, query), {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiClientError(0, 'NETWORK', vi.common.networkError)
  }
  if (!res.ok) throw await parseError(res)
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
