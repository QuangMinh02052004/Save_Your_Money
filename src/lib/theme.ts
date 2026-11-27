import { create } from 'zustand'

export type ThemePreference = 'light' | 'dark' | 'system'

const STORAGE_KEY = 'stk-theme'
const media = () => window.matchMedia('(prefers-color-scheme: dark)')

function readStored(): ThemePreference {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return v === 'light' || v === 'dark' || v === 'system' ? v : 'system'
  } catch {
    return 'system'
  }
}

export function resolveDark(pref: ThemePreference, systemDark: boolean): boolean {
  return pref === 'dark' || (pref === 'system' && systemDark)
}

function apply(pref: ThemePreference) {
  const dark = resolveDark(pref, media().matches)
  document.documentElement.classList.toggle('dark', dark)
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark ? '#111b1d' : '#0f766e')
}

type ThemeState = {
  preference: ThemePreference
  setPreference: (pref: ThemePreference) => void
}

export const useTheme = create<ThemeState>((set) => ({
  preference: readStored(),
  setPreference: (preference) => {
    try {
      localStorage.setItem(STORAGE_KEY, preference)
    } catch {
      // bỏ qua: chế độ riêng tư / storage bị chặn
    }
    apply(preference)
    set({ preference })
  },
}))

/** Gọi 1 lần khi khởi động: áp theme và theo dõi thay đổi theme hệ thống. */
export function initTheme() {
  apply(useTheme.getState().preference)
  media().addEventListener('change', () => apply(useTheme.getState().preference))
}
