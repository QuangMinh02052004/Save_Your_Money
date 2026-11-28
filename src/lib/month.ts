import { addMonths, format, formatISO, isToday, isYesterday, parse } from 'date-fns'
import { vi as viLocale } from 'date-fns/locale'
import { vi } from '@/lib/i18n/vi'

/** 'YYYY-MM' theo giờ máy */
export const currentMonth = (now = new Date()) => format(now, 'yyyy-MM')

export const monthToDate = (month: string) => parse(`${month}-01`, 'yyyy-MM-dd', new Date())

export const shiftMonth = (month: string, delta: number) =>
  format(addMonths(monthToDate(month), delta), 'yyyy-MM')

/** '2026-11' → 'Tháng 11, 2026' */
export const monthLabel = (month: string) => {
  const d = monthToDate(month)
  return `Tháng ${d.getMonth() + 1}, ${d.getFullYear()}`
}

/** '2026-11' → 'T11' (trục biểu đồ) */
export const monthShortLabel = (month: string) => `T${monthToDate(month).getMonth() + 1}`

/** Nhãn nhóm ngày trong danh sách giao dịch */
export function dayLabel(date: Date): string {
  if (isToday(date)) return vi.common.today
  if (isYesterday(date)) return vi.common.yesterday
  const s = format(date, 'EEEE, dd/MM', { locale: viLocale })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** 'yyyy-MM-dd' của một Date theo giờ máy */
export const toDateInput = (d: Date) => format(d, 'yyyy-MM-dd')

/**
 * Ghép ngày người dùng chọn với giờ hiện tại (nếu là hôm nay) hoặc 12:00,
 * trả về ISO có offset, vd. 2026-11-28T19:05:00+07:00.
 */
export function dateInputToIso(dateStr: string, now = new Date()): string {
  const d = parse(dateStr, 'yyyy-MM-dd', now)
  if (toDateInput(now) === dateStr) {
    d.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), 0)
  } else {
    d.setHours(12, 0, 0, 0)
  }
  return formatISO(d)
}
