import { isNative } from '@/lib/platform'

/** Push chỉ bật trên Android KHI đã có google-services.json (nếu không, register() làm crash app). */
export const pushEnabled = () => isNative() && import.meta.env.VITE_FCM_ENABLED === 'true'

type Handlers = {
  onToken: (token: string) => void
  /** Người dùng bấm vào thông báo → điều hướng tới data.route */
  onOpen: (route: string) => void
}

let initialized = false

export async function registerPush({ onToken, onOpen }: Handlers): Promise<'granted' | 'denied' | 'disabled'> {
  if (!pushEnabled()) return 'disabled'
  const { PushNotifications } = await import('@capacitor/push-notifications')

  let perm = await PushNotifications.checkPermissions()
  if (perm.receive === 'prompt' || perm.receive === 'prompt-with-rationale') {
    perm = await PushNotifications.requestPermissions()
  }
  if (perm.receive !== 'granted') return 'denied'

  if (!initialized) {
    initialized = true
    // Kênh phải khớp channel_id server gửi (services/fcm.ts)
    await PushNotifications.createChannel({
      id: 'budget-alerts',
      name: 'Cảnh báo ngân sách',
      description: 'Báo khi chi tiêu chạm 80% / 100% hạn mức',
      importance: 4,
    })
    await PushNotifications.addListener('registration', (t) => onToken(t.value))
    await PushNotifications.addListener('registrationError', (e) => console.warn('FCM registration error', e))
    await PushNotifications.addListener('pushNotificationActionPerformed', (a) => {
      const route = (a.notification.data as { route?: string } | undefined)?.route
      if (route?.startsWith('/')) onOpen(route)
    })
  }
  await PushNotifications.register()
  return 'granted'
}

export async function unregisterPush() {
  if (!pushEnabled()) return
  const { PushNotifications } = await import('@capacitor/push-notifications')
  await PushNotifications.unregister().catch(() => {})
}
