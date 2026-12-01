import { z } from 'zod'

/** Người dùng nhập "hiện tại tôi đang có X" → server suy ra số dư ban đầu. */
export const setBalanceSchema = z.object({
  current: z
    .number({ error: 'Vui lòng nhập số tiền' })
    .int('Số tiền không có số lẻ')
    .min(-999_999_999_999, 'Số tiền quá lớn')
    .max(999_999_999_999, 'Số tiền quá lớn'),
})
export type SetBalanceInput = z.infer<typeof setBalanceSchema>

export type DayTotals = { day: string; income: number; expense: number }

/** start = tiền đầu ngày (dư từ ngày trước chuyển sang), end = tiền cuối ngày. */
export type DayBalance = DayTotals & { start: number; end: number }

export type BalanceReport = {
  /** null = người dùng chưa nhập số tiền đang có (tính như 0) */
  openingBalance: number | null
  /** Số tiền hiện có = ban đầu + tổng thu − tổng chi */
  current: number
  /** Số tiền lúc bắt đầu tháng đang xem */
  monthStart: number
  /** Chỉ các ngày có giao dịch trong tháng, tăng dần */
  days: DayBalance[]
}

/** Số dư ban đầu sao cho (ban đầu + thu − chi toàn thời gian) = số tiền người dùng đang có. */
export function openingFromCurrent(current: number, netAll: number): number {
  return current - netAll
}

/** Cộng dồn từng ngày: tiền cuối ngày hôm trước thành tiền đầu ngày hôm sau. */
export function buildBalanceReport(args: {
  openingBalance: number | null
  netAll: number
  netBeforeMonth: number
  days: DayTotals[]
}): BalanceReport {
  const opening = args.openingBalance ?? 0
  const monthStart = opening + args.netBeforeMonth
  let running = monthStart
  const days = [...args.days]
    .sort((a, b) => a.day.localeCompare(b.day))
    .map((d): DayBalance => {
      const start = running
      running = start + d.income - d.expense
      return { ...d, start, end: running }
    })
  return { openingBalance: args.openingBalance, current: opening + args.netAll, monthStart, days }
}

/** Tiền đầu/cuối của một ngày bất kỳ (ngày không có giao dịch: đầu = cuối = cuối ngày gần nhất trước đó). */
export function balanceOnDay(report: BalanceReport, day: string): { start: number; end: number; income: number; expense: number } {
  let carry = report.monthStart
  for (const d of report.days) {
    if (d.day === day) return { start: d.start, end: d.end, income: d.income, expense: d.expense }
    if (d.day > day) break
    carry = d.end
  }
  return { start: carry, end: carry, income: 0, expense: 0 }
}
