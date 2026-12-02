import { z } from 'zod'
import { amountSchema } from './common.js'
import type { PaymentMethod } from './transaction.js'

const balanceAmount = z
  .number({ error: 'Vui lòng nhập số tiền' })
  .int('Số tiền không có số lẻ')
  .min(-999_999_999_999, 'Số tiền quá lớn')
  .max(999_999_999_999, 'Số tiền quá lớn')

/** cash = trong bóp, pocket = trong túi, bank = tài khoản (ngân hàng, thẻ, ví điện tử) */
export const WALLETS = ['cash', 'pocket', 'bank'] as const
export type Wallet = (typeof WALLETS)[number]
export type WalletAmounts = Record<Wallet, number>

/** Tiền mặt (bóp) → bóp; tiền mặt (túi) → túi; chuyển khoản / thẻ / ví điện tử / khác → tài khoản. */
export const walletOf = (method: PaymentMethod): Wallet =>
  method === 'cash' ? 'cash' : method === 'pocket' ? 'pocket' : 'bank'

/**
 * Người dùng nhập số tiền đang có → server suy ra số dư ban đầu.
 * - { cash, pocket, bank }: tiền trong bóp, trong túi, trong tài khoản
 * - { current }: chỉ tổng (bản app cũ)
 */
export const setBalanceSchema = z.union([
  z.object({ cash: balanceAmount, pocket: balanceAmount.default(0), bank: balanceAmount }),
  z.object({ current: balanceAmount }),
])
export type SetBalanceInput = z.input<typeof setBalanceSchema>

/** Chuyển tiền giữa 2 nguồn (rút ATM, bỏ tiền từ bóp ra túi…). Tổng không đổi. */
export const walletTransferSchema = z
  .object({ from: z.enum(WALLETS), to: z.enum(WALLETS), amount: amountSchema })
  .refine((v) => v.from !== v.to, { message: 'Hãy chọn 2 nguồn tiền khác nhau', path: ['to'] })
export type WalletTransferInput = z.infer<typeof walletTransferSchema>

export type DayTotals = { day: string; income: number; expense: number }

/** start = tiền đầu ngày (dư từ ngày trước chuyển sang), end = tiền cuối ngày. */
export type DayBalance = DayTotals & { start: number; end: number }

export type BalanceReport = {
  /** null = người dùng chưa nhập số tiền đang có (tính như 0) */
  openingBalance: number | null
  /** Số tiền hiện có = ban đầu + tổng thu − tổng chi */
  current: number
  /** Tách theo nguồn tiền; null = chưa nhập tiền trong bóp */
  wallets: WalletAmounts | null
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
  openingPocket: number | null
  netAll: number
  netCash: number
  netPocket: number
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
  const split = args.openingBalance !== null && args.openingCash !== null
  const cash = (args.openingCash ?? 0) + args.netCash
  const pocket = (args.openingPocket ?? 0) + args.netPocket
  return {
    openingBalance: args.openingBalance,
    current,
    wallets: split ? { cash, pocket, bank: current - cash - pocket } : null,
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

/**
 * % của từng nguồn (chỉ tính phần dương), làm tròn số nguyên sao cho tổng đúng 100
 * (phần dư chia cho nguồn có phần lẻ lớn nhất).
 */
export function walletPercents(w: WalletAmounts): WalletAmounts {
  const pos = WALLETS.map((k) => Math.max(0, w[k]))
  const total = pos.reduce((a, b) => a + b, 0)
  if (total === 0) return { cash: 0, pocket: 0, bank: 0 }
  const raw = pos.map((v) => (v / total) * 100)
  const out = raw.map(Math.floor)
  let left = 100 - out.reduce((a, b) => a + b, 0)
  const order = raw.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0])
  for (const [, i] of order) {
    if (left <= 0) break
    out[i]! += 1
    left--
  }
  return { cash: out[0]!, pocket: out[1]!, bank: out[2]! }
}
