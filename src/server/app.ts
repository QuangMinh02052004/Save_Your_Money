import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { ZodError } from 'zod'
import { buildAllowedOrigins, resolveOrigin } from './cors.js'
import { defaultDeps, type AppDeps, type AppEnv } from './deps.js'
import { ApiError, type ApiErrorBody } from './errors.js'
import { attachmentRoutes } from './routes/attachments.js'
import { authRoutes } from './routes/auth.js'
import { budgetRoutes } from './routes/budgets.js'
import { categoryRoutes } from './routes/categories.js'
import { goalRoutes } from './routes/goals.js'
import { healthRoutes } from './routes/health.js'
import { cronRoutes, pushRoutes } from './routes/push.js'
import { reportRoutes } from './routes/reports.js'
import { accountRoutes, settingsRoutes } from './routes/settings.js'
import { transactionRoutes } from './routes/transactions.js'

export function createApp(overrides: Partial<AppDeps> = {}) {
  const deps: AppDeps = { ...defaultDeps, ...overrides }
  const isProd = process.env.NODE_ENV === 'production'
  const allowed = buildAllowedOrigins(process.env.VITE_APP_ORIGIN ?? '', isProd)

  const app = new Hono<AppEnv>().basePath('/api')

  app.use(
    '*',
    cors({
      origin: (origin) => resolveOrigin(origin, allowed),
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization'],
      exposeHeaders: ['Content-Disposition'],
      maxAge: 86400,
    }),
  )
  app.use('*', async (c, next) => {
    c.set('deps', deps)
    await next()
  })

  app.route('/health', healthRoutes)
  app.route('/auth', authRoutes)
  app.route('/categories', categoryRoutes)
  app.route('/transactions', transactionRoutes)
  app.route('/attachments', attachmentRoutes)
  app.route('/reports', reportRoutes)
  app.route('/budgets', budgetRoutes)
  app.route('/goals', goalRoutes)
  app.route('/settings', settingsRoutes)
  app.route('/account', accountRoutes)
  app.route('/push', pushRoutes)
  app.route('/cron', cronRoutes)

  app.notFound((c) =>
    c.json<ApiErrorBody>({ error: { code: 'NOT_FOUND', message: 'Không tìm thấy' } }, 404),
  )

  app.onError((err, c) => {
    if (err instanceof ApiError) {
      return c.json<ApiErrorBody>(
        { error: { code: err.code, message: err.message, details: err.details } },
        err.status,
      )
    }
    if (err instanceof ZodError) {
      return c.json<ApiErrorBody>(
        { error: { code: 'VALIDATION', message: 'Dữ liệu không hợp lệ', details: err.issues } },
        400,
      )
    }
    console.error(err)
    return c.json<ApiErrorBody>(
      { error: { code: 'INTERNAL', message: 'Lỗi máy chủ, vui lòng thử lại' } },
      500,
    )
  })

  return app
}

export type AppType = ReturnType<typeof createApp>
