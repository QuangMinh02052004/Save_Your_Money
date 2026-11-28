import { Preferences } from '@capacitor/preferences'
import type { AuthTokens } from '@/lib/schemas/auth'
import { isNative } from '@/lib/platform'

/**
 * Trừu tượng lưu token: Android dùng @capacitor/preferences (SharedPreferences),
 * web dùng localStorage. KHÔNG dùng cookie (webview Android xử lý không ổn định).
 */
export interface TokenStorage {
  /** fresh = bỏ qua cache, đọc lại từ storage (phát hiện tab khác đã refresh). */
  get(opts?: { fresh?: boolean }): Promise<AuthTokens | null>
  set(tokens: AuthTokens): Promise<void>
  clear(): Promise<void>
}

const KEY = 'stk.auth.tokens'

function parse(raw: string | null | undefined): AuthTokens | null {
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as Partial<AuthTokens>
    return typeof v.accessToken === 'string' && typeof v.refreshToken === 'string'
      ? { accessToken: v.accessToken, refreshToken: v.refreshToken }
      : null
  } catch {
    return null
  }
}

type RawBackend = {
  read(): Promise<string | null>
  write(value: string): Promise<void>
  remove(): Promise<void>
}

const localStorageBackend: RawBackend = {
  read: async () => {
    try {
      return localStorage.getItem(KEY)
    } catch {
      return null
    }
  },
  write: async (v) => {
    try {
      localStorage.setItem(KEY, v)
    } catch {
      // storage bị chặn: token chỉ sống trong bộ nhớ
    }
  },
  remove: async () => {
    try {
      localStorage.removeItem(KEY)
    } catch {
      // bỏ qua
    }
  },
}

const preferencesBackend: RawBackend = {
  read: async () => (await Preferences.get({ key: KEY })).value,
  write: (value) => Preferences.set({ key: KEY, value }),
  remove: () => Preferences.remove({ key: KEY }),
}

/** Bọc backend bằng cache bộ nhớ để mỗi request không phải đọc storage. */
export function createTokenStorage(backend: RawBackend): TokenStorage {
  let cache: AuthTokens | null | undefined

  return {
    async get(opts) {
      if (cache === undefined || opts?.fresh) cache = parse(await backend.read())
      return cache
    },
    async set(tokens) {
      cache = tokens
      await backend.write(JSON.stringify(tokens))
    },
    async clear() {
      cache = null
      await backend.remove()
    },
  }
}

export function createMemoryBackend(initial: string | null = null): RawBackend {
  let value = initial
  return {
    read: async () => value,
    write: async (v) => {
      value = v
    },
    remove: async () => {
      value = null
    },
  }
}

let instance: TokenStorage | undefined

export function getTokenStorage(): TokenStorage {
  instance ??= createTokenStorage(isNative() ? preferencesBackend : localStorageBackend)
  return instance
}
