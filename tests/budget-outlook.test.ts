import { describe, expect, it } from 'vitest'
import { applyStep, budgetOutlook } from '../src/features/budgets/outlook'

describe('budgetOutlook — còn được chi bao nhiêu', () => {
  const now = new Date(2026, 11, 5, 20, 0) // 05/12/2026, tháng 12 có 31 ngày

  it('tháng này: chia phần còn lại cho số ngày còn lại (tính cả hôm nay)', () => {
    const o = budgetOutlook(5_000_000, 1_750_000, '2026-12', now)
    expect(o).toEqual({ left: 3_250_000, daysLeft: 27, perDay: 120_000, period: 'current' })
  })

  it('đã vượt → left âm, không có mức mỗi ngày', () => {
    expect(budgetOutlook(1_000_000, 1_250_000, '2026-12', now)).toMatchObject({ left: -250_000, perDay: 0 })
  })

  it('ngày cuối tháng: còn 1 ngày', () => {
    const o = budgetOutlook(300_000, 0, '2026-12', new Date(2026, 11, 31, 9))
    expect(o).toMatchObject({ daysLeft: 1, perDay: 300_000 })
  })

  it('tháng đã qua / tháng sau', () => {
    expect(budgetOutlook(3_000_000, 2_000_000, '2026-11', now)).toMatchObject({ period: 'past', daysLeft: 0, perDay: 0, left: 1_000_000 })
    expect(budgetOutlook(3_000_000, 0, '2027-01', now)).toMatchObject({ period: 'future', daysLeft: 31, perDay: 96_000 })
  })

  it('nút chỉnh nhanh không cho số âm', () => {
    expect(applyStep(1_000_000, -100_000)).toBe(900_000)
    expect(applyStep(null, 500_000)).toBe(500_000)
    expect(applyStep(100_000, -500_000)).toBeNull()
  })
})
