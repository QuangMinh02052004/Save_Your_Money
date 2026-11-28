import { Hono, type Context } from 'hono'
import { loginSchema, refreshSchema, registerSchema } from '../../lib/schemas/auth.js'
import type { AppEnv } from '../deps.js'
import { ApiError } from '../errors.js'
import { requireAuth } from '../middleware/auth.js'
import * as auth from '../services/auth.js'
import { parseJson } from '../validate.js'

const authDeps = (c: Context<AppEnv>): auth.AuthDeps => {
  const repos = c.var.deps.repos()
  return { users: repos.users, refreshTokens: repos.refreshTokens, secrets: c.var.deps.secrets() }
}

export const authRoutes = new Hono<AppEnv>()
  .post('/register', async (c) => {
    const input = await parseJson(c, registerSchema)
    return c.json(await auth.register(authDeps(c), input), 201)
  })
  .post('/login', async (c) => {
    const input = await parseJson(c, loginSchema)
    return c.json(await auth.login(authDeps(c), input))
  })
  .post('/refresh', async (c) => {
    const { refreshToken } = await parseJson(c, refreshSchema)
    return c.json(await auth.refresh(authDeps(c), refreshToken))
  })
  // Logout không yêu cầu access token còn hạn: chỉ cần refresh token để thu hồi.
  .post('/logout', async (c) => {
    const { refreshToken } = await parseJson(c, refreshSchema)
    await auth.logout(authDeps(c), refreshToken)
    return c.body(null, 204)
  })
  .get('/me', requireAuth, async (c) => {
    const user = await c.var.deps.repos().users.findById(c.var.userId)
    if (!user) throw new ApiError(401, 'UNAUTHORIZED', 'Tài khoản không tồn tại')
    return c.json({ user: auth.toPublicUser(user) })
  })
