import { z } from 'zod'

/**
 * Chỉ nhận endpoint của push service thật (Apple, Google, Mozilla, Microsoft)
 * để máy chủ không bị lợi dụng gửi request tới địa chỉ tuỳ ý.
 */
const PUSH_HOST_SUFFIXES = ['.push.apple.com', '.googleapis.com', '.push.services.mozilla.com', '.notify.windows.com']

export const isKnownPushEndpoint = (url: string) => {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && PUSH_HOST_SUFFIXES.some((s) => `.${u.hostname}`.endsWith(s))
  } catch {
    return false
  }
}

const b64url = (min: number, max: number) =>
  z
    .string()
    .min(min)
    .max(max)
    .regex(/^[A-Za-z0-9_-]+={0,2}$/, 'Khoá không hợp lệ')

const endpoint = z.string().max(2048).refine(isKnownPushEndpoint, 'Địa chỉ nhận thông báo không hợp lệ')

/** Đúng hình dạng PushSubscription.toJSON() của trình duyệt */
export const webPushSubscribeSchema = z.object({
  endpoint,
  keys: z.object({
    p256dh: b64url(80, 100), // điểm P-256 65 byte
    auth: b64url(16, 32), // 16 byte
  }),
})
export type WebPushSubscribeInput = z.infer<typeof webPushSubscribeSchema>

export const webPushUnsubscribeSchema = z.object({ endpoint })

export type WebPushInfo = {
  /** null = máy chủ chưa cấu hình Web Push */
  publicKey: string | null
  /** số thiết bị (trình duyệt / iPhone) đang nhận thông báo */
  devices: number
}
