import { Hono, type Context } from 'hono'
import { uuidSchema } from '../../lib/schemas/common.js'
import {
  transactionInputSchema,
  transactionQuerySchema,
  transactionUpdateSchema,
  type Transaction,
} from '../../lib/schemas/transaction.js'
import type { AppEnv } from '../deps.js'
import { ApiError } from '../errors.js'
import { requireAuth } from '../middleware/auth.js'
import { afterTransactionWrite } from '../services/budget-alerts.js'
import { parseJson, parseParam, parseQuery } from '../validate.js'

const notFound = () => new ApiError(404, 'NOT_FOUND', 'Không tìm thấy giao dịch')

/** Danh mục phải thuộc user và cùng loại thu/chi với giao dịch. */
async function assertCategory(c: Context<AppEnv>, categoryId: string, type: Transaction['type']) {
  const category = await c.var.deps.repos().categories.findById(c.var.userId, categoryId)
  if (!category) throw new ApiError(400, 'INVALID_CATEGORY', 'Danh mục không tồn tại')
  if (category.type !== type) {
    throw new ApiError(400, 'CATEGORY_TYPE_MISMATCH', 'Danh mục không khớp loại thu/chi')
  }
}

export const transactionRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get('/', async (c) => {
    const { cursor, limit, ...filters } = parseQuery(c, transactionQuerySchema)
    const repos = c.var.deps.repos()
    const timezone = await repos.settings.getTimezone(c.var.userId)
    const page = await repos.transactions.list(c.var.userId, { ...filters, timezone }, { cursor, limit })
    return c.json(page)
  })
  .get('/:id', async (c) => {
    const id = parseParam(c, 'id', uuidSchema)
    const tx = await c.var.deps.repos().transactions.findById(c.var.userId, id)
    if (!tx) throw notFound()
    return c.json(tx)
  })
  .post('/', async (c) => {
    const data = await parseJson(c, transactionInputSchema)
    await assertCategory(c, data.categoryId, data.type)
    const transaction = await c.var.deps.repos().transactions.create(c.var.userId, data)
    const alerts = await afterTransactionWrite(c, [transaction])
    return c.json({ transaction, alerts }, 201)
  })
  .patch('/:id', async (c) => {
    const id = parseParam(c, 'id', uuidSchema)
    const data = await parseJson(c, transactionUpdateSchema)
    const repo = c.var.deps.repos().transactions
    const current = await repo.findById(c.var.userId, id)
    if (!current) throw notFound()
    const merged = { ...current, ...data }
    if (data.categoryId || data.type) await assertCategory(c, merged.categoryId, merged.type)
    const transaction = await repo.update(c.var.userId, id, data)
    if (!transaction) throw notFound()
    const alerts = await afterTransactionWrite(c, [current, transaction])
    return c.json({ transaction, alerts })
  })
  .delete('/:id', async (c) => {
    const id = parseParam(c, 'id', uuidSchema)
    const repo = c.var.deps.repos().transactions
    const current = await repo.findById(c.var.userId, id)
    if (!current || !(await repo.remove(c.var.userId, id))) throw notFound()
    await afterTransactionWrite(c, [current])
    return c.body(null, 204)
  })
