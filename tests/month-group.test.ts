import { describe, expect, it } from 'vitest'
import { changeRatio } from '@/features/dashboard/SummaryCard'
import { groupByDay } from '@/features/transactions/group'
import { computeSummary } from '@/lib/schemas/report'
import { dateInputToIso, monthLabel, shiftMonth } from '@/lib/month'
import type { Transaction } from '@/lib/schemas/transaction'

const tx = (id: string, occurredAt: string, type: 'income' | 'expense', amount: number): Transaction => ({
  id,
  occurredAt,
  type,
  amount,
  categoryId: 'c',
  note: null,
  paymentMethod: 'cash',
  attachmentCount: 0,
  createdAt: occurredAt,
})

describe('month helpers', () => {
  it('shiftMonth qua năm', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
  })
  it('monthLabel', () => {
    expect(monthLabel('2026-11')).toBe('Tháng 11, 2026')
  })
  it('dateInputToIso: hôm nay giữ giờ hiện tại, ngày khác đặt 12:00', () => {
    const now = new Date(2026, 10, 28, 19, 5, 30)
    expect(new Date(dateInputToIso('2026-11-28', now)).getTime()).toBe(new Date(2026, 10, 28, 19, 5, 30).getTime())
    expect(new Date(dateInputToIso('2026-11-20', now)).getTime()).toBe(new Date(2026, 10, 20, 12, 0, 0).getTime())
  })
})

describe('groupByDay', () => {
  it('gom theo ngày, tính tổng thu/chi', () => {
    const groups = groupByDay([
      tx('1', new Date(2026, 10, 28, 20).toISOString(), 'expense', 50_000),
      tx('2', new Date(2026, 10, 28, 9).toISOString(), 'income', 200_000),
      tx('3', new Date(2026, 10, 27, 9).toISOString(), 'expense', 10_000),
    ])
    expect(groups).toHaveLength(2)
    expect(groups[0]).toMatchObject({ day: '2026-11-28', income: 200_000, expense: 50_000 })
    expect(groups[1]?.items).toHaveLength(1)
  })
})

describe('summary', () => {
  it('tỷ lệ tiết kiệm & thay đổi so với tháng trước', () => {
    const s = computeSummary('2026-11', { income: 20_000_000, expense: 15_000_000, count: 10 }, { income: 0, expense: 10_000_000 })
    expect(s.balance).toBe(5_000_000)
    expect(s.savingRate).toBe(0.25)
    expect(changeRatio(s.expense, s.previous.expense)).toBe(0.5)
    expect(changeRatio(s.income, s.previous.income)).toBeNull()
    expect(computeSummary('2026-11', { income: 0, expense: 1, count: 1 }, { income: 0, expense: 0 }).savingRate).toBeNull()
  })
})
