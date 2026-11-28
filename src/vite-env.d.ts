/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_APP_ORIGIN?: string
  readonly VITE_APP_VERSION?: string
  /** 'true' khi đã cấu hình Firebase (google-services.json) cho Android */
  readonly VITE_FCM_ENABLED?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
