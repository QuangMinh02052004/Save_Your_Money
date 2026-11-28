import { Hono } from 'hono'
import { uuidSchema } from '../../lib/schemas/common.js'
import { depositCreateSchema, goalCreateSchema, goalUpdateSchema } from '../../lib/schemas/goal.js'
import type { AppEnv } from '../deps.js'
import { ApiError } from '../errors.js'
import { requireAuth } from '../middleware/auth.js'
import { parseJson, parseParam } from '../validate.js'

const notFound = () => new ApiError(404, 'NOT_FOUND', 'Không tìm thấy mục tiêu')

export const goalRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get('/', async (c) => c.json({ items: await c.var.deps.repos().goals.list(c.var.userId) }))
  .post('/', async (c) => {
    const input = await parseJson(c, goalCreateSchema)
    return c.json(await c.var.deps.repos().goals.create(c.var.userId, input), 201)
  })
  .patch('/:id', async (c) => {
    const id = parseParam(c, 'id', uuidSchema)
    const input = await parseJson(c, goalUpdateSchema)
    const goal = await c.var.deps.repos().goals.update(c.var.userId, id, input)
    if (!goal) throw notFound()
    return c.json(goal)
  })
  .delete('/:id', async (c) => {
    const id = parseParam(c, 'id', uuidSchema)
    if (!(await c.var.deps.repos().goals.remove(c.var.userId, id))) throw notFound()
    return c.body(null, 204)
  })
  .get('/:id/deposits', async (c) => {
    const id = parseParam(c, 'id', uuidSchema)
    const repo = c.var.deps.repos().goals
    if (!(await repo.findById(c.var.userId, id))) throw notFound()
    return c.json({ items: await repo.listDeposits(c.var.userId, id) })
  })
  .post('/:id/deposits', async (c) => {
    const id = parseParam(c, 'id', uuidSchema)
    const input = await parseJson(c, depositCreateSchema)
    const repo = c.var.deps.repos().goals
    if (!(await repo.findById(c.var.userId, id))) throw notFound()
    const deposit = await repo.addDeposit(c.var.userId, id, input)
    const goal = await repo.findById(c.var.userId, id)
    return c.json({ deposit, goal }, 201)
  })
  .delete('/:id/deposits/:depositId', async (c) => {
    const id = parseParam(c, 'id', uuidSchema)
    const depositId = parseParam(c, 'depositId', uuidSchema)
    const repo = c.var.deps.repos().goals
    if (!(await repo.removeDeposit(c.var.userId, id, depositId))) {
      throw new ApiError(404, 'NOT_FOUND', 'Không tìm thấy khoản nạp')
    }
    return c.body(null, 204)
  })
