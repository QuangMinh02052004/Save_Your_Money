import { sql } from 'drizzle-orm'
import { Hono } from 'hono'
import { getDb } from '../db.js'

export const healthRoutes = new Hono().get('/', async (c) => {
  const checkDb = c.req.query('db') === '1'
  if (!checkDb) return c.json({ ok: true })
  const started = Date.now()
  await getDb().execute(sql`select 1`)
  return c.json({ ok: true, db: 'up', latencyMs: Date.now() - started })
})
