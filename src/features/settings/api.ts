import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { create } from 'zustand'
import { api } from '@/lib/api-client'
import { filenameFromDisposition, saveTextFile } from '@/lib/export'
import { setCurrencyDisplay, type CurrencyDisplay } from '@/lib/format'
import type { Settings, SettingsUpdate } from '@/lib/schemas/settings'
import { useTheme } from '@/lib/theme'

export const settingsKey = ['settings'] as const

/** Kiểu hiển thị tiền — đổi giá trị này remount cây route để mọi số tiền vẽ lại. */
export const useMoneyDisplay = create<{ display: CurrencyDisplay; set: (d: CurrencyDisplay) => void }>((set) => ({
  display: 'symbol',
  set: (display) => {
    setCurrencyDisplay(display)
    set({ display })
  },
}))

/** Áp cài đặt từ server lên client (theme, định dạng tiền). */
export function applySettings(s: Settings) {
  if (useTheme.getState().preference !== s.theme) useTheme.getState().setPreference(s.theme)
  if (useMoneyDisplay.getState().display !== s.currencyDisplay) useMoneyDisplay.getState().set(s.currencyDisplay)
}

export function useSettings() {
  return useQuery({
    queryKey: settingsKey,
    queryFn: async () => {
      const s = await api.get<Settings>('/settings')
      applySettings(s)
      return s
    },
    staleTime: 10 * 60_000,
  })
}

export function useUpdateSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (patch: SettingsUpdate) => api.patch<Settings>('/settings', patch),
    onMutate: async (patch) => {
      // optimistic: áp ngay cho mượt
      const prev = qc.getQueryData<Settings>(settingsKey)
      if (prev) {
        const next = { ...prev, ...patch } as Settings
        qc.setQueryData(settingsKey, next)
        applySettings(next)
      }
      return { prev }
    },
    onError: (_e, _p, ctx) => {
      if (ctx?.prev) {
        qc.setQueryData(settingsKey, ctx.prev)
        applySettings(ctx.prev)
      }
    },
    onSuccess: (s) => qc.setQueryData(settingsKey, s),
  })
}

export function useExportCsv() {
  return useMutation({
    mutationFn: async () => {
      const res = await api.get<Response>('/account/export/transactions.csv', { raw: true })
      const name = filenameFromDisposition(res.headers.get('Content-Disposition'), 'so-tiet-kiem.csv')
      await saveTextFile(name, await res.text())
    },
  })
}

export function useWipeData() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (confirm: string) => api.delete<void>('/account/data', { body: { confirm } }),
    onSuccess: () => qc.invalidateQueries(),
  })
}
