import { Capacitor } from '@capacitor/core'

export const isNative = (): boolean => Capacitor.isNativePlatform()
export const isAndroid = (): boolean => Capacitor.getPlatform() === 'android'

/**
 * Màn hình cảm ứng (điện thoại, tablet): không tự focus vào ô nhập khi mở form,
 * để bàn phím chỉ bật lên khi người dùng chạm vào ô.
 */
export const isTouchDevice = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true
