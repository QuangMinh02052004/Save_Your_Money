import { addDays, addMonths, format, formatISO, isSameWeek, isToday, isYesterday, parse, subWeeks } from 'date-fns'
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

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Nhãn nhóm ngày trong danh sách giao dịch: 'Hôm nay', 'Hôm qua' hoặc 'Thứ Hai' */
export function dayLabel(date: Date): string {
  if (isToday(date)) return vi.common.today
  if (isYesterday(date)) return vi.common.yesterday
  return capitalize(format(date, 'EEEE', { locale: viLocale }))
}

/** Dòng phụ dưới nhãn ngày: 'Thứ Ba, 02/12/2026' (hôm nay / hôm qua) hoặc '02/12/2026' */
export function dayDetail(date: Date): string {
  const d = format(date, 'dd/MM/yyyy')
  return isToday(date) || isYesterday(date) ? `${capitalize(format(date, 'EEEE', { locale: viLocale }))}, ${d}` : d
}

/** '19:05' */
export const timeLabel = (date: Date) => format(date, 'HH:mm')

/** Thời điểm ngắn cho danh sách không nhóm theo ngày: 'Hôm nay 19:05', 'Hôm qua 08:30', '28/11 12:00' */
export function whenLabel(date: Date): string {
  const day = isToday(date) ? vi.common.today : isYesterday(date) ? vi.common.yesterday : format(date, 'dd/MM')
  return `${day} ${timeLabel(date)}`
}

/** Tuần thứ Hai → Chủ nhật: { title: 'Tuần này' | 'Tuần trước' | 'Tuần', range: '01/12 – 07/12' } */
export function weekLabel(start: Date, now = new Date()): { title: string; range: string } {
  const opts = { weekStartsOn: 1 } as const
  const title = isSameWeek(start, now, opts)
    ? vi.tx.thisWeek
    : isSameWeek(start, subWeeks(now, 1), opts)
      ? vi.tx.lastWeek
      : vi.tx.week
  return { title, range: `${format(start, 'dd/MM')} – ${format(addDays(start, 6), 'dd/MM')}` }
}

/** 'yyyy-MM-dd' của một Date theo giờ máy */
export const toDateInput = (d: Date) => format(d, 'yyyy-MM-dd')

/**
 * Ghép ngày người dùng chọn với giờ hiện tại (nếu là hôm nay) hoặc 12:00,
 * trả về ISO có offset, vd. 2026-11-28T19:05:00+07:00.
 */
/** Ghép ngày + giờ người dùng chọn ('2026-11-28', '19:05') thành ISO có offset. */
export function dateTimeInputToIso(dateStr: string, timeStr: string): string {
  return formatISO(parse(`${dateStr} ${timeStr}`, 'yyyy-MM-dd HH:mm', new Date()))
}

export function dateInputToIso(dateStr: string, now = new Date()): string {
  const d = parse(dateStr, 'yyyy-MM-dd', now)
  if (toDateInput(now) === dateStr) {
    d.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), 0)
  } else {
    d.setHours(12, 0, 0, 0)
  }
  return formatISO(d)
}
