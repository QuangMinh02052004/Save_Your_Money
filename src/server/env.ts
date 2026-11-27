import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  VITE_APP_ORIGIN: z.string().default(''),
  FCM_PROJECT_ID: z.string().optional(),
  FCM_CLIENT_EMAIL: z.string().optional(),
  FCM_PRIVATE_KEY: z.string().optional(),
})

export type Env = z.infer<typeof envSchema>

let cached: Env | undefined

/** Đọc + validate env lúc cần (lazy) để test/unit không crash khi thiếu biến. */
export function getEnv(): Env {
  if (!cached) {
    const parsed = envSchema.safeParse(process.env)
    if (!parsed.success) {
      const keys = parsed.error.issues.map((i) => i.path.join('.')).join(', ')
      throw new Error(`Biến môi trường không hợp lệ: ${keys}`)
    }
    cached = parsed.data
  }
  return cached
}
