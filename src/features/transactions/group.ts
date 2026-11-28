import { format } from 'date-fns'
import type { Transaction } from '@/lib/schemas/transaction'

export type DayGroup = { day: string; date: Date; items: Transaction[]; income: number; expense: number }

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
