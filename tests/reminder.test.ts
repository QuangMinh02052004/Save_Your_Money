import { describe, expect, it } from 'vitest'
import { parseTime, shouldShowReminderBanner } from '@/lib/reminder'

describe('parseTime', () => {
  it('HH:mm hợp lệ / không hợp lệ', () => {
    expect(parseTime('21:05')).toEqual({ hour: 21, minute: 5 })
    expect(parseTime('24:00')).toBeNull()
    expect(parseTime('9:00')).toBeNull()
  })
})

describe('shouldShowReminderBanner (web)', () => {
  const at = (h: number, m = 0) => new Date(2026, 10, 28, h, m)
  const base = { notifyTime: '21:00', hasTransactionToday: false, dismissedOn: null }

  it('trước giờ nhắc → ẩn; sau giờ nhắc → hiện', () => {
    expect(shouldShowReminderBanner({ ...base, now: at(20, 59) })).toBe(false)
    expect(shouldShowReminderBanner({ ...base, now: at(21, 0) })).toBe(true)
  })
  it('đã ghi giao dịch hôm nay / đã bấm "Để sau" hôm nay / tắt nhắc → ẩn', () => {
    expect(shouldShowReminderBanner({ ...base, hasTransactionToday: true, now: at(22) })).toBe(false)
    expect(shouldShowReminderBanner({ ...base, dismissedOn: '2026-11-28', now: at(22) })).toBe(false)
    expect(shouldShowReminderBanner({ ...base, notifyTime: null, now: at(22) })).toBe(false)
  })
  it('"Để sau" từ hôm qua không ảnh hưởng hôm nay', () => {
    expect(shouldShowReminderBanner({ ...base, dismissedOn: '2026-11-27', now: at(22) })).toBe(true)
  })
})
