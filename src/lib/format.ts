import { format as fnsFormat } from 'date-fns'
import { vi as viLocale } from 'date-fns/locale'

const vndFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
})

const numberFormatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 })
const decimalFormatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })

/** Intl dùng NBSP giữa số và ₫ — chuẩn hoá về space thường cho nhất quán. */
const normalizeSpaces = (s: string) => s.replace(/\s/g, ' ')

export type CurrencyDisplay = 'symbol' | 'code' | 'short'

let currencyDisplay: CurrencyDisplay = 'symbol'

/** Đổi kiểu hiển thị tiền toàn app (từ Cài đặt). */
export function setCurrencyDisplay(d: CurrencyDisplay) {
  currencyDisplay = d
}

/** 1000000 → "1.000.000 ₫" | "1.000.000 VND" | "1.000.000đ" (theo cài đặt) */
export function formatVND(amount: number, display: CurrencyDisplay = currencyDisplay): string {
  const n = Math.round(amount)
  if (display === 'code') return `${formatNumber(n)} VND`
  if (display === 'short') return `${formatNumber(n)}đ`
  return normalizeSpaces(vndFormatter.format(n))
}

/** 1000000 → "1.000.000" (dùng trong ô nhập) */
export function formatNumber(amount: number): string {
  return normalizeSpaces(numberFormatter.format(Math.round(amount)))
}

/** "1.000.000 ₫" | "1000000" | "1,000,000" → 1000000. Trả về null nếu không có chữ số. */
export function parseVND(input: string): number | null {
  const digits = input.replace(/[^\d]/g, '')
  if (!digits) return null
  const n = Number(digits)
  return Number.isSafeInteger(n) ? n : null
}

/** 1_250_000 → "1,25 tr"; 3_500_000_000 → "3,5 tỷ" — cho trục biểu đồ */
export function formatCompactVND(amount: number): string {
  const abs = Math.abs(amount)
  const sign = amount < 0 ? '-' : ''
  if (abs >= 1e9) return `${sign}${decimalFormatter.format(abs / 1e9)} tỷ`
  if (abs >= 1e6) return `${sign}${decimalFormatter.format(abs / 1e6)} tr`
  if (abs >= 1e3) return `${sign}${decimalFormatter.format(abs / 1e3)} k`
  return `${sign}${decimalFormatter.format(abs)}`
}

export function formatDate(date: Date | string | number, pattern = 'dd/MM/yyyy'): string {
  return fnsFormat(new Date(date), pattern, { locale: viLocale })
}

/** 0.8234 → "82,3%" */
export function formatPercent(ratio: number, digits = 1): string {
  return normalizeSpaces(
    new Intl.NumberFormat('vi-VN', { style: 'percent', maximumFractionDigits: digits }).format(
      ratio,
    ),
  )
}
