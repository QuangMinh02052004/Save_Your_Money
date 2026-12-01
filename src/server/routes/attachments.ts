import { Hono } from 'hono'
import { uuidSchema } from '../../lib/schemas/common.js'
import type { AppEnv } from '../deps.js'
import { ApiError } from '../errors.js'
import { requireAuth } from '../middleware/auth.js'
import { parseParam } from '../validate.js'

const notFound = () => new ApiError(404, 'NOT_FOUND', 'Không tìm thấy ảnh')

/** Ảnh chứng từ: tải ảnh (binary) và xoá. Upload nằm ở /transactions/:id/attachments. */
export const attachmentRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get('/:id', async (c) => {
    const id = parseParam(c, 'id', uuidSchema)
    const row = await c.var.deps.repos().attachments.getData(c.var.userId, id)
    if (!row) throw notFound()
    const bytes = new Uint8Array(Buffer.from(row.data, 'base64'))
    return c.body(bytes, 200, {
      'Content-Type': row.mime,
      // id không bao giờ đổi nội dung
      'Cache-Control': 'private, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    })
  })
  .delete('/:id', async (c) => {
    const id = parseParam(c, 'id', uuidSchema)
    if (!(await c.var.deps.repos().attachments.remove(c.var.userId, id))) throw notFound()
    return c.body(null, 204)
  })
