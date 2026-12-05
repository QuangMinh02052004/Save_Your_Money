import { getDaysInMonth } from 'date-fns'
import { currentMonth, monthToDate } from '@/lib/month'

export type BudgetOutlook = {
  /** còn được chi (âm = đã vượt) */
  left: number
  /** số ngày còn lại tính cả hôm nay; 0 với tháng đã qua */
  daysLeft: number
  /** mỗi ngày còn chi được (làm tròn xuống 1.000 ₫); 0 khi đã hết / tháng đã qua */
  perDay: number
  period: 'past' | 'current' | 'future'
}

/** Từ số tiền được chi + đã chi → còn bao nhiêu, mỗi ngày tiêu được bao nhiêu. */
export function budgetOutlook(limit: number, spent: number, month: string, now = new Date()): BudgetOutlook {
  const left = limit - spent
  const cur = currentMonth(now)
  const days = getDaysInMonth(monthToDate(month))
  const period = month < cur ? 'past' : month > cur ? 'future' : 'current'
  const daysLeft = period === 'past' ? 0 : period === 'future' ? days : days - now.getDate() + 1
  const perDay = daysLeft > 0 && left > 0 ? Math.floor(left / daysLeft / 1000) * 1000 : 0
  return { left, daysLeft, perDay, period }
}

/** Bước chỉnh nhanh số tiền trong form ngân sách */
export const QUICK_STEPS = [-500_000, -100_000, 100_000, 500_000] as const

export const applyStep = (value: number | null, step: number) => Math.max(0, (value ?? 0) + step) || null
