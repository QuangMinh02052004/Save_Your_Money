import { format, startOfWeek } from 'date-fns'
import type { Transaction } from '@/lib/schemas/transaction'

export type DayGroup = { day: string; date: Date; items: Transaction[]; income: number; expense: number }

/** Tuần bắt đầu thứ Hai; start = 00:00 thứ Hai của tuần. */
export type WeekGroup = { key: string; start: Date; days: DayGroup[]; income: number; expense: number }

/** Nhóm giao dịch (đã sắp giảm dần) theo ngày theo giờ máy. */
export function groupByDay(items: Transaction[]): DayGroup[] {
  const groups: DayGroup[] = []
  const index = new Map<string, DayGroup>()
  for (const tx of items) {
    const date = new Date(tx.occurredAt)
    const day = format(date, 'yyyy-MM-dd')
    let g = index.get(day)
    if (!g) {
      g = { day, date, items: [], income: 0, expense: 0 }
      index.set(day, g)
      groups.push(g)
    }
    g.items.push(tx)
    if (tx.type === 'income') g.income += tx.amount
    else g.expense += tx.amount
  }
  return groups
}

/** Nhóm các ngày (đã sắp giảm dần) theo tuần thứ Hai → Chủ nhật. */
export function groupByWeek(items: Transaction[]): WeekGroup[] {
  const weeks: WeekGroup[] = []
  for (const d of groupByDay(items)) {
    const start = startOfWeek(d.date, { weekStartsOn: 1 })
    const key = format(start, 'yyyy-MM-dd')
    let w = weeks.at(-1)
    if (!w || w.key !== key) {
      w = { key, start, days: [], income: 0, expense: 0 }
      weeks.push(w)
    }
    w.days.push(d)
    w.income += d.income
    w.expense += d.expense
  }
  return weeks
}
