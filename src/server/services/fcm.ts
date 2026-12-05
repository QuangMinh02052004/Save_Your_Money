import { importPKCS8, SignJWT } from 'jose'

/**
 * FCM HTTP v1 (Legacy API dùng server key đã bị Google tắt).
 * Xác thực bằng service account: ký JWT RS256 → đổi lấy OAuth access token (cache ~1 giờ).
 */
export type FcmConfig = { projectId: string; clientEmail: string; privateKey: string }

export type PushMessage = {
  title: string
  body: string
  /** Dữ liệu kèm theo (chỉ string) — client dùng `route` để mở đúng màn hình */
  data?: Record<string, string>
  /** Web Push: thông báo cùng tag thay thế nhau thay vì chồng lên */
  tag?: string
}

export type SendResult = 'ok' | 'invalid-token' | 'error'

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging'
const TOKEN_URL = 'https://oauth2.googleapis.com/token'

export function createFcmClient(config: FcmConfig, fetchImpl: typeof fetch = fetch) {
  let cached: { token: string; expiresAt: number } | null = null

  async function accessToken(): Promise<string> {
    if (cached && cached.expiresAt > Date.now() + 60_000) return cached.token
    // Env thường lưu "\n" dạng ký tự thoát
    const key = await importPKCS8(config.privateKey.replace(/\\n/g, '\n'), 'RS256')
    const now = Math.floor(Date.now() / 1000)
    const assertion = await new SignJWT({ scope: SCOPE })
      .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
      .setIssuer(config.clientEmail)
      .setSubject(config.clientEmail)
      .setAudience(TOKEN_URL)
      .setIssuedAt(now)
      .setExpirationTime(now + 3600)
      .sign(key)

    const res = await fetchImpl(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    })
    if (!res.ok) throw new Error(`FCM OAuth thất bại: ${res.status}`)
    const json = (await res.json()) as { access_token: string; expires_in: number }
    cached = { token: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 }
    return json.access_token
  }

  async function send(deviceToken: string, msg: PushMessage): Promise<SendResult> {
    try {
      const res = await fetchImpl(`https://fcm.googleapis.com/v1/projects/${config.projectId}/messages:send`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: {
            token: deviceToken,
            notification: { title: msg.title, body: msg.body },
            data: msg.data ?? {},
            android: { priority: 'high', notification: { channel_id: 'budget-alerts' } },
          },
        }),
      })
      if (res.ok) return 'ok'
      const body = (await res.json().catch(() => ({}))) as {
        error?: { status?: string; details?: { errorCode?: string }[] }
      }
      const code = body.error?.details?.find((d) => d.errorCode)?.errorCode ?? body.error?.status
      // Token hết hạn / app bị gỡ → xoá token khỏi DB
      if (res.status === 404 || code === 'UNREGISTERED' || code === 'INVALID_ARGUMENT') return 'invalid-token'
      return 'error'
    } catch {
      return 'error'
    }
  }

  return { send, accessToken }
}

export type FcmClient = ReturnType<typeof createFcmClient>

export function fcmConfigFromEnv(env: {
  FCM_PROJECT_ID?: string | undefined
  FCM_CLIENT_EMAIL?: string | undefined
  FCM_PRIVATE_KEY?: string | undefined
}): FcmConfig | null {
  if (!env.FCM_PROJECT_ID || !env.FCM_CLIENT_EMAIL || !env.FCM_PRIVATE_KEY) return null
  return { projectId: env.FCM_PROJECT_ID, clientEmail: env.FCM_CLIENT_EMAIL, privateKey: env.FCM_PRIVATE_KEY }
}
