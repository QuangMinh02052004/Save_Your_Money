// Dùng chung client + server. Chỉ import tương đối có đuôi .js (server chạy ESM thuần).
import { z } from 'zod'

/** NUMERIC(15,0) → tối đa 15 chữ số */
export const MAX_AMOUNT = 999_999_999_999_999

export const amountSchema = z
  .number({ error: 'Vui lòng nhập số tiền' })
  .int('Số tiền phải là số nguyên')
  .positive('Số tiền phải lớn hơn 0')
  .max(MAX_AMOUNT, 'Số tiền quá lớn')

export const uuidSchema = z.uuid('ID không hợp lệ')

/** 'YYYY-MM' */
export const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Tháng phải có dạng YYYY-MM')

/** 'YYYY-MM-DD' */
export const dateOnlySchema = z.iso.date('Ngày không hợp lệ')

/** ISO datetime có offset, vd. 2026-11-28T09:30:00.000+07:00 hoặc ...Z */
export const dateTimeSchema = z.iso.datetime({ offset: true, error: 'Thời gian không hợp lệ' })

export const txTypeSchema = z.enum(['income', 'expense'])
export type TxType = z.infer<typeof txTypeSchema>

export const optionalNote = z
  .string()
  .trim()
  .max(500, 'Ghi chú tối đa 500 ký tự')
  .optional()
  .nullable()
  .transform((v) => (v ? v : null))

export type Paginated<T> = { items: T[]; nextCursor: string | null }
