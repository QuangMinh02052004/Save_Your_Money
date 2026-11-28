import { Hono } from 'hono'
import { budgetCopySchema, budgetCreateSchema, budgetUpdateSchema } from '../../lib/schemas/budget.js'
import { uuidSchema } from '../../lib/schemas/common.js'
import { monthQuerySchema } from '../../lib/schemas/report.js'
import type { AppEnv } from '../deps.js'
import { ApiError } from '../errors.js'
import { requireAuth } from '../middleware/auth.js'
import { recheckBudgets, toBudgetWithUsage } from '../services/budget-alerts.js'
import { parseJson, parseParam, parseQuery } from '../validate.js'

const notFound = () => new ApiError(404, 'NOT_FOUND', 'Không tìm thấy ngân sách')

export const budgetRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get('/', async (c) => {
    const { month } = parseQuery(c, monthQuerySchema)
    const repos = c.var.deps.repos()
    const tz = await repos.settings.getTimezone(c.var.userId)
    const items = (await repos.budgets.listWithUsage(c.var.userId, month, tz)).map(toBudgetWithUsage)
    return c.json({ items })
  })
  .post('/', async (c) => {
    const input = await parseJson(c, budgetCreateSchema)
    const repos = c.var.deps.repos()
    if (input.categoryId) {
      const cat = await repos.categories.findById(c.var.userId, input.categoryId)
      if (!cat) throw new ApiError(400, 'INVALID_CATEGORY', 'Danh mục không tồn tại')
      if (cat.type !== 'expense') {
        throw new ApiError(400, 'CATEGORY_TYPE_MISMATCH', 'Chỉ đặt ngân sách cho danh mục chi tiêu')
      }
    }
    const id = await repos.budgets.create(c.var.userId, input)
    if (!id) throw new ApiError(409, 'DUPLICATE', 'Danh mục này đã có ngân sách trong tháng')
    const alerts = await recheckBudgets(c, input.month)
    return c.json({ id, alerts }, 201)
  })
  .post('/copy', async (c) => {
    const { from, to } = await parseJson(c, budgetCopySchema)
    const copied = await c.var.deps.repos().budgets.copyMonth(c.var.userId, from, to)
    const alerts = copied > 0 ? await recheckBudgets(c, to) : []
    return c.json({ copied, alerts })
  })
  .patch('/:id', async (c) => {
    const id = parseParam(c, 'id', uuidSchema)
    const { limitAmount } = await parseJson(c, budgetUpdateSchema)
    const repo = c.var.deps.repos().budgets
    const current = await repo.findById(c.var.userId, id)
    if (!current || !(await repo.updateLimit(c.var.userId, id, limitAmount))) throw notFound()
    const alerts = await recheckBudgets(c, current.month)
    return c.json({ id, alerts })
  })
  .delete('/:id', async (c) => {
    const id = parseParam(c, 'id', uuidSchema)
    if (!(await c.var.deps.repos().budgets.remove(c.var.userId, id))) throw notFound()
    return c.body(null, 204)
  })
