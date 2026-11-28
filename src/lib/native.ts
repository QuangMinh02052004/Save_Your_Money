import { isNative } from '@/lib/platform'

/**
 * Khởi tạo hành vi riêng Android (gọi 1 lần khi app khởi động).
 * Nút Back phần cứng: đóng sheet/dialog đang mở → lùi trang → thu nhỏ app ở màn hình gốc.
 */
export async function initNative(navigateBack: () => void) {
  if (!isNative()) return
  const { App } = await import('@capacitor/app')

  await App.addListener('backButton', ({ canGoBack }) => {
    const openOverlay = document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"][data-state="open"], [role="listbox"][data-state="open"]')
    if (openOverlay) {
      // Radix/vaul đóng overlay khi nhận Escape
      document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      openOverlay.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      return
    }
    const atRoot = ['/', '/login'].includes(window.location.pathname)
    if (canGoBack && !atRoot) navigateBack()
    else void App.minimizeApp()
  })
}
