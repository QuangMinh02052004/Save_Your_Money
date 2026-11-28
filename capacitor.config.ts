import type { CapacitorConfig } from '@capacitor/cli'

/**
 * CHỈ Android (không cài @capacitor/ios).
 * Origin của webview = https://localhost → đã nằm trong whitelist CORS của API.
 * API gọi tới VITE_API_BASE_URL (xem .env.android) — build bằng `pnpm build:android`.
 */
const config: CapacitorConfig = {
  appId: 'com.quangminh.sotietkiem',
  appName: 'Sổ Tiết Kiệm',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    // Chỉ bật debug webview (chrome://inspect) ở bản debug
    webContentsDebuggingEnabled: process.env.NODE_ENV !== 'production',
  },
  plugins: {
    SystemBars: {
      // Tiêm --safe-area-inset-* cho WebView cũ; app dùng viewport-fit=cover
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
    },
  },
}

export default config
