import type { Category } from '../../lib/schemas/category.js'
import { PAYMENT_METHOD_LABELS, type Transaction } from '../../lib/schemas/transaction.js'

/** Escape theo RFC 4180 + chặn CSV injection (ô bắt đầu bằng = + - @ bị Excel hiểu là công thức). */
export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  let s = String(value)
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function formatInZone(iso: string, timeZone: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value]),
  )
  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`
}

/** CSV UTF-8 có BOM để Excel đọc đúng tiếng Việt. Số tiền để dạng số thuần (không dấu chấm). */
export function buildTransactionsCsv(items: Transaction[], categories: Category[], timeZone: string): string {
  const catName = new Map(categories.map((c) => [c.id, c.name]))
  const header = ['Ngày', 'Loại', 'Danh mục', 'Số tiền (VND)', 'Phương thức', 'Ghi chú']
  const rows = items.map((t) => [
    formatInZone(t.occurredAt, timeZone),
    t.type === 'income' ? 'Thu nhập' : 'Chi tiêu',
    catName.get(t.categoryId) ?? '',
    t.amount,
    PAYMENT_METHOD_LABELS[t.paymentMethod],
    t.note,
  ])
  return '﻿' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}
