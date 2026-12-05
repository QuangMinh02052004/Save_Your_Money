import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { onBeforeLogout } from '@/features/auth/store'
import { useTransactionSheet } from '@/features/transactions/sheet-store'
import { disableWebPush, registerServiceWorker, resyncWebPush } from '@/lib/web-push'

/**
 * Gắn 1 lần trong AppShell (bản web / iPhone):
 * - Đăng ký service worker, đồng bộ lại thiết bị đã bật thông báo lên máy chủ.
 * - Bấm vào thông báo → mở đúng màn hình; "?add=1" (nhắc ghi chi tiêu) → mở luôn form thêm giao dịch.
 * - Đăng xuất: gỡ thiết bị khỏi tài khoản để người sau dùng máy không nhận thông báo của mình.
 */
export function WebPushBridge() {
  const navigate = useNavigate()
  const location = useLocation()
  const openNew = useTransactionSheet((s) => s.openNew)

  useEffect(() => {
    void registerServiceWorker().then(() => resyncWebPush().catch(() => {}))
  }, [])

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const onMessage = (e: MessageEvent<{ type?: string; route?: string }>) => {
      const route = e.data?.route
      if (e.data?.type === 'navigate' && route?.startsWith('/')) navigate(route)
    }
    navigator.serviceWorker.addEventListener('message', onMessage)
    return () => navigator.serviceWorker.removeEventListener('message', onMessage)
  }, [navigate])

  const wantsAdd = new URLSearchParams(location.search).get('add') === '1'
  useEffect(() => {
    if (!wantsAdd) return
    navigate(location.pathname, { replace: true })
    openNew()
  }, [wantsAdd, location.pathname, navigate, openNew])

  useEffect(() => onBeforeLogout(() => disableWebPush()), [])

  return null
}
