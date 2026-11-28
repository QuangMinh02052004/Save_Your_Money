import { create } from 'zustand'
import { api, configureApiClient } from '@/lib/api-client'
import { getTokenStorage } from '@/lib/auth'
import type { AuthResponse, LoginInput, PublicUser, RegisterInput } from '@/lib/schemas/auth'

type Status = 'loading' | 'authenticated' | 'anonymous'

type AuthState = {
  status: Status
  user: PublicUser | null
  /** Đặt khi phiên hết hạn ngoài ý muốn — trang login hiện thông báo. */
  expired: boolean
  bootstrap: () => Promise<void>
  login: (input: LoginInput) => Promise<void>
  register: (input: RegisterInput) => Promise<void>
  logout: () => Promise<void>
}

/** Chạy TRƯỚC khi xoá token (còn gọi API được): gỡ FCM token, huỷ lịch nhắc… Tối đa 3 giây. */
const beforeLogoutHooks = new Set<() => Promise<void>>()
export const onBeforeLogout = (fn: () => Promise<void>) => {
  beforeLogoutHooks.add(fn)
  return () => {
    beforeLogoutHooks.delete(fn)
  }
}

/** Hook để các module khác (query cache…) dọn dữ liệu khi đăng xuất. */
const logoutListeners = new Set<() => void>()
export const onLogout = (fn: () => void) => {
  logoutListeners.add(fn)
  return () => logoutListeners.delete(fn)
}

export const useAuth = create<AuthState>((set, get) => {
  const storage = getTokenStorage()

  const signedOut = (expired: boolean) => {
    logoutListeners.forEach((fn) => fn())
    set({ status: 'anonymous', user: null, expired })
  }

  configureApiClient({
    storage,
    onAuthFailure: () => {
      if (get().status === 'authenticated') signedOut(true)
    },
  })

  const acceptAuth = async (res: AuthResponse) => {
    await storage.set({ accessToken: res.accessToken, refreshToken: res.refreshToken })
    set({ status: 'authenticated', user: res.user, expired: false })
  }

  return {
    status: 'loading',
    user: null,
    expired: false,

    async bootstrap() {
      const tokens = await storage.get()
      if (!tokens) return set({ status: 'anonymous' })
      try {
        const { user } = await api.get<{ user: PublicUser }>('/auth/me')
        set({ status: 'authenticated', user })
      } catch (err) {
        // Lỗi mạng: vẫn giữ token, cho vào app (dữ liệu sẽ báo lỗi + nút thử lại).
        const isNetwork = err instanceof Error && 'code' in err && err.code === 'NETWORK'
        if (isNetwork) set({ status: 'authenticated', user: null })
        else {
          await storage.clear()
          set({ status: 'anonymous' })
        }
      }
    },

    async login(input) {
      await acceptAuth(await api.post<AuthResponse>('/auth/login', input, { auth: false }))
    },

    async register(input) {
      await acceptAuth(await api.post<AuthResponse>('/auth/register', input, { auth: false }))
    },

    async logout() {
      await Promise.race([
        Promise.allSettled([...beforeLogoutHooks].map((fn) => fn())),
        new Promise((r) => setTimeout(r, 3000)),
      ])
      const tokens = await storage.get()
      await storage.clear()
      signedOut(false)
      if (tokens) {
        // best-effort: thu hồi refresh token ở server
        api.post('/auth/logout', { refreshToken: tokens.refreshToken }, { auth: false }).catch(() => {})
      }
    },
  }
})
