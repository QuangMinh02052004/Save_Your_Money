import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { WebPushInfo } from '@/lib/schemas/push'
import { webPushAvailable } from '@/lib/web-push'

export const webPushKey = ['push', 'web'] as const

/** Khoá VAPID công khai + số thiết bị đang nhận thông báo */
export function useWebPushInfo() {
  return useQuery({
    queryKey: webPushKey,
    queryFn: () => api.get<WebPushInfo>('/push/web'),
    enabled: webPushAvailable(),
    staleTime: 10 * 60_000,
  })
}
