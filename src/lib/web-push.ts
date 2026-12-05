import { api } from '@/lib/api-client'
import { isNative } from '@/lib/platform'
import type { WebPushInfo, WebPushSubscribeInput } from '@/lib/schemas/push'

/**
 * Web Push cho iPhone (iOS 16.4+, mở app từ biểu tượng ngoài Màn hình chính) và trình duyệt máy tính / Android.
 * Android bản APK dùng FCM (lib/push.ts) nên ở đây bỏ qua.
 */
export type WebPushState =
  /** trình duyệt không hỗ trợ */
  | 'unsupported'
  /** iPhone/iPad đang mở trong Safari: phải "Thêm vào MH chính" rồi mở từ đó */
  | 'needs-install'
  /** đã bấm "Không cho phép" */
  | 'denied'
  | 'off'
  | 'on'

const SW_URL = '/sw.js'

export const isIos = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  // iPadOS báo là Mac
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches === true ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

const hasPushApi = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

export function webPushAvailable(): boolean {
  return !isNative() && hasPushApi()
}

/** Đăng ký service worker sớm (lúc mở app) để khi bấm "Bật" chỉ còn xin quyền. */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (isNative() || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null
  try {
    return await navigator.serviceWorker.register(SW_URL, { scope: '/' })
  } catch (err) {
    console.warn('Không đăng ký được service worker', err)
    return null
  }
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration('/')
  return (await reg?.pushManager.getSubscription()) ?? null
}

export async function getWebPushState(): Promise<WebPushState> {
  if (isNative()) return 'unsupported'
  if (!hasPushApi()) return isIos() && !isStandalone() ? 'needs-install' : 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  if (Notification.permission !== 'granted') return 'off'
  return (await currentSubscription()) ? 'on' : 'off'
}

export function base64UrlToBytes(s: string): Uint8Array<ArrayBuffer> {
  const b64 = (s + '='.repeat((4 - (s.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(b64)
  const out = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

const sameKey = (a: ArrayBuffer | null, b: Uint8Array) =>
  a !== null && a.byteLength === b.length && new Uint8Array(a).every((x, i) => x === b[i])

function toInput(sub: PushSubscription): WebPushSubscribeInput {
  const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } }
  return { endpoint: json.endpoint, keys: { p256dh: json.keys.p256dh, auth: json.keys.auth } }
}

/**
 * Bật thông báo. PHẢI gọi trực tiếp trong sự kiện bấm nút (iOS chỉ cho xin quyền khi người dùng chạm),
 * nên publicKey cần có sẵn trước khi bấm.
 */
export async function enableWebPush(publicKey: string): Promise<WebPushState> {
  if (!webPushAvailable()) return getWebPushState()
  // gọi requestPermission đầu tiên, trước mọi await khác
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off'

  const reg = (await navigator.serviceWorker.getRegistration('/')) ?? (await registerServiceWorker())
  if (!reg) throw new Error('Trình duyệt không chạy được service worker')
  await navigator.serviceWorker.ready

  const key = base64UrlToBytes(publicKey)
  let sub = await reg.pushManager.getSubscription()
  // máy chủ đổi khoá VAPID → đăng ký lại
  if (sub && !sameKey(sub.options.applicationServerKey, key)) {
    await sub.unsubscribe().catch(() => {})
    sub = null
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  await api.put('/push/web', toInput(sub))
  return 'on'
}

/** Tắt trên máy này: gỡ khỏi máy chủ rồi huỷ đăng ký trình duyệt. */
export async function disableWebPush(): Promise<void> {
  if (!webPushAvailable()) return
  const sub = await currentSubscription()
  if (!sub) return
  await api.delete('/push/web', { body: { endpoint: sub.endpoint } }).catch(() => {})
  await sub.unsubscribe().catch(() => {})
}

/**
 * Mở app: nếu máy đã bật thông báo thì gửi lại subscription lên máy chủ (idempotent) —
 * phòng khi đăng nhập tài khoản khác hoặc máy chủ đã xoá.
 */
export async function resyncWebPush(): Promise<void> {
  if (!webPushAvailable() || Notification.permission !== 'granted') return
  const sub = await currentSubscription()
  if (!sub) return
  const info = await api.get<WebPushInfo>('/push/web')
  if (!info.publicKey) return
  if (!sameKey(sub.options.applicationServerKey, base64UrlToBytes(info.publicKey))) {
    await enableWebPush(info.publicKey)
    return
  }
  await api.put('/push/web', toInput(sub))
}
