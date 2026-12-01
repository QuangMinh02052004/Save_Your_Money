import { Hono, type Context } from 'hono'
import {
  attachmentUploadSchema,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS_PER_TX,
  sniffImageMime,
} from '../../lib/schemas/attachment.js'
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
  .get('/:id/attachments', async (c) => {
    const id = parseParam(c, 'id', uuidSchema)
    const repos = c.var.deps.repos()
    if (!(await repos.transactions.findById(c.var.userId, id))) throw notFound()
    return c.json({ items: await repos.attachments.listByTransaction(c.var.userId, id) })
  })
  .post('/:id/attachments', async (c) => {
    const id = parseParam(c, 'id', uuidSchema)
    const input = await parseJson(c, attachmentUploadSchema)
    const repos = c.var.deps.repos()
    if (!(await repos.transactions.findById(c.var.userId, id))) throw notFound()

    const bytes = Buffer.from(input.data, 'base64')
    const mime = sniffImageMime(bytes)
    if (!mime) throw new ApiError(400, 'INVALID_IMAGE', 'Tệp không phải ảnh JPEG/PNG/WebP')
    if (bytes.byteLength > MAX_ATTACHMENT_BYTES) throw new ApiError(413, 'TOO_LARGE', 'Ảnh quá lớn (tối đa 1,5 MB)')
    if ((await repos.attachments.countByTransaction(c.var.userId, id)) >= MAX_ATTACHMENTS_PER_TX) {
      throw new ApiError(409, 'TOO_MANY', `Mỗi giao dịch tối đa ${MAX_ATTACHMENTS_PER_TX} ảnh`)
    }
    const attachment = await repos.attachments.create(c.var.userId, id, {
      mime,
      data: input.data,
      byteSize: bytes.byteLength,
      width: input.width,
      height: input.height,
    })
    return c.json(attachment, 201)
  })
  .delete('/:id', async (c) => {
    const id = parseParam(c, 'id', uuidSchema)
    const repo = c.var.deps.repos().transactions
    const current = await repo.findById(c.var.userId, id)
    if (!current || !(await repo.remove(c.var.userId, id))) throw notFound()
    await afterTransactionWrite(c, [current])
    return c.body(null, 204)
  })
