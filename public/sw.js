/* Service worker của Sổ Tiết Kiệm — chỉ để nhận thông báo đẩy (Web Push).
 * Không cache gì, nên không ảnh hưởng việc cập nhật app. */

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let msg
  try {
    msg = event.data ? event.data.json() : {}
  } catch {
    msg = { body: event.data ? event.data.text() : '' }
  }
  const route = msg.data && typeof msg.data.route === 'string' ? msg.data.route : '/'
  // iOS bắt buộc mỗi push phải hiện thông báo, nếu không sẽ thu hồi quyền
  event.waitUntil(
    self.registration.showNotification(msg.title || 'Sổ Tiết Kiệm', {
      body: msg.body || '',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      lang: 'vi',
      tag: msg.tag,
      renotify: Boolean(msg.tag),
      data: { route },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const route = (event.notification.data && event.notification.data.route) || '/'
  const url = new URL(route, self.location.origin).href
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const open = windows.find((w) => new URL(w.url).origin === self.location.origin)
      if (open) {
        await open.focus()
        // app (React Router) tự chuyển trang, không tải lại
        open.postMessage({ type: 'navigate', route })
        return
      }
      await self.clients.openWindow(url)
    })(),
  )
})
