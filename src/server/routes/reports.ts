import { Hono } from 'hono'
import { computeSummary, monthQuerySchema } from '../../lib/schemas/report.js'
import type { AppEnv } from '../deps.js'
import { requireAuth } from '../middleware/auth.js'
import { prevMonth } from '../sql.js'
import { parseQuery } from '../validate.js'

export const reportRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get('/summary', async (c) => {
    const { month } = parseQuery(c, monthQuerySchema)
    const repos = c.var.deps.repos()
    const tz = await repos.settings.getTimezone(c.var.userId)
    const [cur, prev] = await Promise.all([
      repos.reports.totals(c.var.userId, month, tz),
      repos.reports.totals(c.var.userId, prevMonth(month), tz),
    ])
    return c.json(computeSummary(month, cur, { income: prev.income, expense: prev.expense }))
  })
