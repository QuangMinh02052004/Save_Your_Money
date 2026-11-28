import { createMiddleware } from 'hono/factory'
import type { AppEnv } from '../deps.js'
import { ApiError } from '../errors.js'
import { verifyAccessToken } from '../services/tokens.js'

/**
 * Bắt buộc `Authorization: Bearer <accessToken>`. Gắn `userId` vào context —
 * mọi repository đều phải lọc theo userId này.
 * TOKEN_EXPIRED giúp client biết cần gọi /auth/refresh.
 */
export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const header = c.req.header('Authorization') ?? ''
  const match = /^Bearer\s+(.+)$/i.exec(header)
  if (!match?.[1]) throw new ApiError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập')

  const result = await verifyAccessToken(match[1], c.var.deps.secrets())
  if (!result.ok) {
    throw result.reason === 'expired'
      ? new ApiError(401, 'TOKEN_EXPIRED', 'Phiên đã hết hạn')
      : new ApiError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập')
  }
  c.set('userId', result.userId)
  await next()
})
