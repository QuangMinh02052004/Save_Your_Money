import { describe, expect, it } from 'vitest'
import { expectedPeriods, fillTrend } from '../src/lib/schemas/report'
import { foldCategories } from '../src/features/reports/fold'

describe('expectedPeriods', () => {
  it('ngày: đủ số ngày của tháng (kể cả tháng 2 năm nhuận)', () => {
    expect(expectedPeriods('2026-11', 'day')).toHaveLength(30)
    expect(expectedPeriods('2028-02', 'day').at(-1)).toBe('2028-02-29')
  })
  it('tuần: bắt đầu thứ Hai, phủ cả tháng', () => {
    // 01/11/2026 là Chủ nhật → tuần đầu bắt đầu 26/10
    expect(expectedPeriods('2026-11', 'week')).toEqual([
      '2026-10-26',
      '2026-11-02',
      '2026-11-09',
      '2026-11-16',
      '2026-11-23',
      '2026-11-30',
    ])
  })
  it('tháng: 12 tháng tính tới tháng đang xem, qua năm', () => {
    const p = expectedPeriods('2026-03', 'month')
    expect(p).toHaveLength(12)
    expect(p[0]).toBe('2025-04')
    expect(p.at(-1)).toBe('2026-03')
  })
})

describe('fillTrend', () => {
  it('điền 0 cho kỳ trống, giữ kỳ có dữ liệu', () => {
    const r = fillTrend([{ period: '2026-11-05', income: 0, expense: 100 }], '2026-11', 'day')
    expect(r).toHaveLength(30)
    expect(r[4]).toEqual({ period: '2026-11-05', income: 0, expense: 100 })
    expect(r[0]).toEqual({ period: '2026-11-01', income: 0, expense: 0 })
  })
})

describe('foldCategories', () => {
  it('giữ top N, gộp phần còn lại vào "Khác"', () => {
    const items = Array.from({ length: 9 }, (_, i) => ({ categoryId: `c${i}`, total: 100 - i * 10, count: 1 }))
    const r = foldCategories(items, 6)
    expect(r).toHaveLength(7)
    expect(r.at(-1)).toMatchObject({ categoryId: null, total: 40 + 30 + 20, count: 3 })
  })
  it('ít danh mục thì không gộp', () => {
    expect(foldCategories([{ categoryId: 'a', total: 1, count: 1 }], 6)).toHaveLength(1)
  })
})

