import { vi } from '@/lib/i18n/vi'
import { isNative } from '@/lib/platform'

const REMINDER_ID = 1001

/** 'HH:mm' → { hour, minute } */
export function parseTime(hhmm: string): { hour: number; minute: number } | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm)
  return m ? { hour: Number(m[1]), minute: Number(m[2]) } : null
}

/**
 * Android: lịch nhắc lặp mỗi ngày bằng local notification (chạy cả khi offline, đúng giờ máy).
 * null = tắt. Web không làm gì (dùng banner trong app).
 */
export async function syncDailyReminder(notifyTime: string | null): Promise<'scheduled' | 'cancelled' | 'denied' | 'skipped'> {
  if (!isNative()) return 'skipped'
  const { LocalNotifications } = await import('@capacitor/local-notifications')
  await LocalNotifications.cancel({ notifications: [{ id: REMINDER_ID }] })

  const time = notifyTime ? parseTime(notifyTime) : null
  if (!time) return 'cancelled'

  let perm = await LocalNotifications.checkPermissions()
  if (perm.display !== 'granted') perm = await LocalNotifications.requestPermissions()
  if (perm.display !== 'granted') return 'denied'

  await LocalNotifications.createChannel({
    id: 'daily-reminder',
    name: 'Nhắc ghi chi tiêu',
    importance: 3,
  })
  await LocalNotifications.schedule({
    notifications: [
      {
        id: REMINDER_ID,
        title: vi.reminder.title,
        body: vi.reminder.body,
        channelId: 'daily-reminder',
        schedule: { on: { hour: time.hour, minute: time.minute }, repeats: true, allowWhileIdle: true },
        // Nhắc hằng tối không cần đúng từng giây → không xin quyền "Báo thức chính xác"
        // (nếu không plugin mở màn Cài đặt Android ngay lần đầu mở app).
        isExactNotification: false,
        extra: { route: '/' },
      },
    ],
  })
  return 'scheduled'
}

/** Web: có nên hiện banner nhắc không — đã qua giờ nhắc, hôm nay chưa ghi giao dịch, chưa bấm "Để sau". */
export function shouldShowReminderBanner(opts: {
  notifyTime: string | null
  hasTransactionToday: boolean
  dismissedOn: string | null
  now?: Date
}): boolean {
  const now = opts.now ?? new Date()
  const time = opts.notifyTime ? parseTime(opts.notifyTime) : null
  if (!time || opts.hasTransactionToday) return false
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  if (opts.dismissedOn === today) return false
  return now.getHours() * 60 + now.getMinutes() >= time.hour * 60 + time.minute
}
