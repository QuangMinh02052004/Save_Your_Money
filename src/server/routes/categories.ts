import { Hono } from 'hono'
import { categoryCreateSchema, categoryUpdateSchema } from '../../lib/schemas/category.js'
import { uuidSchema } from '../../lib/schemas/common.js'
import type { AppEnv } from '../deps.js'
import { ApiError } from '../errors.js'
import { requireAuth } from '../middleware/auth.js'
import { parseJson, parseParam } from '../validate.js'

const notFound = () => new ApiError(404, 'NOT_FOUND', 'Không tìm thấy danh mục')
const duplicate = () => new ApiError(409, 'DUPLICATE', 'Đã có danh mục cùng tên')

export const categoryRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get('/', async (c) => {
    const items = await c.var.deps.repos().categories.list(c.var.userId)
    return c.json({ items })
  })
  .post('/', async (c) => {
    const input = await parseJson(c, categoryCreateSchema)
    const repo = c.var.deps.repos().categories
    if (await repo.existsByName(c.var.userId, input.type, input.name)) throw duplicate()
    return c.json(await repo.create(c.var.userId, input), 201)
  })
  .patch('/:id', async (c) => {
    const id = parseParam(c, 'id', uuidSchema)
    const input = await parseJson(c, categoryUpdateSchema)
    const repo = c.var.deps.repos().categories
    const current = await repo.findById(c.var.userId, id)
    if (!current) throw notFound()
    if (input.name && (await repo.existsByName(c.var.userId, current.type, input.name, id))) {
      throw duplicate()
    }
    const updated = await repo.update(c.var.userId, id, input)
    if (!updated) throw notFound()
    return c.json(updated)
  })
  .delete('/:id', async (c) => {
    const id = parseParam(c, 'id', uuidSchema)
    const repo = c.var.deps.repos().categories
    const current = await repo.findById(c.var.userId, id)
    if (!current) throw notFound()
    if (current.isFallback) {
      throw new ApiError(409, 'FALLBACK_CATEGORY', `Không thể xoá danh mục "${current.name}"`)
    }
    const fallback = await repo.findFallback(c.var.userId, current.type)
    if (!fallback) throw new ApiError(500, 'NO_FALLBACK', 'Thiếu danh mục dự phòng')
    await repo.removeAndReassign(c.var.userId, id, fallback.id)
    return c.body(null, 204)
  })
