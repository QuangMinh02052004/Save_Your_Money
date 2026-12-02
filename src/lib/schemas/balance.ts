import { z } from 'zod'
import { amountSchema } from './common.js'
import type { PaymentMethod } from './transaction.js'

const balanceAmount = z
  .number({ error: 'Vui lòng nhập số tiền' })
  .int('Số tiền không có số lẻ')
  .min(-999_999_999_999, 'Số tiền quá lớn')
  .max(999_999_999_999, 'Số tiền quá lớn')

/**
 * Người dùng nhập số tiền đang có → server suy ra số dư ban đầu.
 * - { cash, bank }: tiền trong bóp + tiền trong tài khoản
 * - { current }: chỉ tổng (bản app cũ)
 */
export const setBalanceSchema = z.union([
  z.object({ cash: balanceAmount, bank: balanceAmount }),
  z.object({ current: balanceAmount }),
])
export type SetBalanceInput = z.infer<typeof setBalanceSchema>

/** withdraw: rút từ tài khoản ra bóp · deposit: nạp tiền trong bóp vào tài khoản */
export const TRANSFER_DIRECTIONS = ['withdraw', 'deposit'] as const
export type TransferDirection = (typeof TRANSFER_DIRECTIONS)[number]
export const walletTransferSchema = z.object({
  direction: z.enum(TRANSFER_DIRECTIONS),
  amount: amountSchema,
})
export type WalletTransferInput = z.infer<typeof walletTransferSchema>

export type Wallet = 'cash' | 'bank'
/** Trả bằng tiền mặt → tiền trong bóp; chuyển khoản / thẻ / ví điện tử / khác → tài khoản. */
export const walletOf = (method: PaymentMethod): Wallet => (method === 'cash' ? 'cash' : 'bank')

export type DayTotals = { day: string; income: number; expense: number }

/** start = tiền đầu ngày (dư từ ngày trước chuyển sang), end = tiền cuối ngày. */
export type DayBalance = DayTotals & { start: number; end: number }

export type BalanceReport = {
  /** null = người dùng chưa nhập số tiền đang có (tính như 0) */
  openingBalance: number | null
  /** Số tiền hiện có = ban đầu + tổng thu − tổng chi */
  current: number
  /** Tách theo ví; null = chưa nhập tiền trong bóp */
  wallets: { cash: number; bank: number } | null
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
  openingCash: number | null
  netAll: number
  netCash: number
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
  const current = opening + args.netAll
  const cash = args.openingBalance !== null && args.openingCash !== null ? args.openingCash + args.netCash : null
  return {
    openingBalance: args.openingBalance,
    current,
    wallets: cash === null ? null : { cash, bank: current - cash },
    monthStart,
    days,
  }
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
