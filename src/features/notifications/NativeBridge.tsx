import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { onBeforeLogout } from '@/features/auth/store'
import { useSettings, useUpdateSettings } from '@/features/settings/api'
import { api } from '@/lib/api-client'
import { registerPush, unregisterPush } from '@/lib/push'
import { syncDailyReminder } from '@/lib/reminder'

/**
 * Gắn 1 lần trong AppShell (chỉ có tác dụng trên Android):
 * - Đăng ký FCM, gửi token lên server, mở đúng màn hình khi bấm thông báo.
 * - Lên lịch nhắc ghi chi tiêu mỗi tối theo settings.notifyTime.
 * - Đăng xuất: gỡ token khỏi server + huỷ lịch nhắc.
 */
export function NativeBridge() {
  const navigate = useNavigate()
  const { data: settings } = useSettings()
  const update = useUpdateSettings()
  const { mutate } = update

  useEffect(() => {
    void registerPush({
      onToken: (fcmToken) => mutate({ fcmToken }),
      onOpen: (route) => navigate(route),
    })
  }, [mutate, navigate])

  const notifyTime = settings?.notifyTime
  useEffect(() => {
    if (notifyTime === undefined) return
    void syncDailyReminder(notifyTime)
  }, [notifyTime])

  useEffect(
    () =>
      onBeforeLogout(async () => {
        await Promise.allSettled([
          api.patch('/settings', { fcmToken: null }),
          unregisterPush(),
          syncDailyReminder(null),
        ])
      }),
    [],
  )

  return null
}
