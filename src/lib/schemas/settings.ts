import { z } from 'zod'

export const THEMES = ['light', 'dark', 'system'] as const
export const CURRENCY_DISPLAYS = ['symbol', 'code', 'short'] as const
export type CurrencyDisplay = (typeof CURRENCY_DISPLAYS)[number]

const isValidTimeZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

export const settingsUpdateSchema = z
  .object({
    timezone: z.string().max(64).refine(isValidTimeZone, 'Múi giờ không hợp lệ'),
    /** 'HH:mm' hoặc null = tắt nhắc */
    notifyTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Giờ phải có dạng HH:mm')
      .nullable(),
    currencyDisplay: z.enum(CURRENCY_DISPLAYS),
    theme: z.enum(THEMES),
    fcmToken: z.string().max(4096).nullable(),
  })
  .partial()
export type SettingsUpdate = z.infer<typeof settingsUpdateSchema>

export type Settings = {
  timezone: string
  notifyTime: string | null
  currency: string
  currencyDisplay: CurrencyDisplay
  theme: (typeof THEMES)[number]
  hasPushToken: boolean
  /** null = chưa nhập số tiền đang có */
  openingBalance: number | null
}
