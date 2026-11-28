import { PgDialect } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'
import { buildTransactionWhere } from '../src/server/repositories/transactions'
import { decodeCursor, encodeCursor, escapeLike, prevMonth } from '../src/server/sql'

const dialect = new PgDialect()

describe('buildTransactionWhere', () => {
  it('luôn lọc theo user_id và tính ranh giới tháng theo múi giờ user', () => {
    const q = dialect.sqlToQuery(
      buildTransactionWhere('user-1', { timezone: 'Asia/Ho_Chi_Minh', month: '2026-11', type: 'expense', q: '50%_off' }),
    )
    expect(q.sql).toContain('"transactions"."user_id" = $1')
    expect(q.sql).toContain('at time zone')
    expect(q.params).toEqual(
      expect.arrayContaining(['user-1', '2026-11-01', 'Asia/Ho_Chi_Minh', 'expense', '%50\\%\\_off%']),
    )
  })
})

describe('sql helpers', () => {
  it('cursor round-trip & từ chối cursor rác', () => {
    const c = { t: '2026-11-28T05:00:00.000Z', id: '3f2b8f8e-2a59-4c1f-9d0e-0a1b2c3d4e5f' }
    expect(decodeCursor(encodeCursor(c))).toEqual(c)
    expect(decodeCursor('rác')).toBeNull()
    expect(decodeCursor(Buffer.from('{"t":"x","id":"y"}').toString('base64url'))).toBeNull()
    expect(decodeCursor(undefined)).toBeNull()
  })
  it('escapeLike', () => {
    expect(escapeLike('a%b_c\\')).toBe('a\\%b\\_c\\\\')
  })
  it('prevMonth', () => {
    expect(prevMonth('2026-01')).toBe('2025-12')
    expect(prevMonth('2026-11')).toBe('2026-10')
  })
})
