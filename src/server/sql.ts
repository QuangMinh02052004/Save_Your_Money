import { sql, type SQL } from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'

/**
 * Điều kiện "cột timestamptz nằm trong tháng YYYY-MM theo múi giờ của user".
 * Ranh giới tháng tính trong Postgres: '2026-11-01'::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'.
 */
export function inMonth(col: PgColumn | SQL, month: string, tz: string): SQL {
  const start = `${month}-01`
  return sql`(${col} >= (${start}::timestamp at time zone ${tz}) and ${col} < ((${start}::timestamp + interval '1 month') at time zone ${tz}))`
}

/** Escape ký tự đặc biệt của LIKE/ILIKE */
export const escapeLike = (s: string) => s.replace(/[\\%_]/g, (m) => `\\${m}`)

type Cursor = { t: string; id: string }

export function encodeCursor(c: Cursor): string {
  return Buffer.from(JSON.stringify(c)).toString('base64url')
}

export function decodeCursor(raw: string | undefined): Cursor | null {
  if (!raw) return null
  try {
    const v = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Partial<Cursor>
    if (typeof v.t !== 'string' || typeof v.id !== 'string') return null
    if (Number.isNaN(Date.parse(v.t))) return null
    if (!/^[0-9a-f-]{36}$/i.test(v.id)) return null
    return { t: v.t, id: v.id }
  } catch {
    return null
  }
}

/** Tháng trước của 'YYYY-MM' */
export function prevMonth(month: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number]
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}
