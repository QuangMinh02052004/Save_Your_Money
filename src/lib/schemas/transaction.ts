import { z } from 'zod'
import {
  amountSchema,
  dateTimeSchema,
  monthSchema,
  optionalNote,
  txTypeSchema,
  uuidSchema,
  type TxType,
} from './common.js'

export const PAYMENT_METHODS = ['cash', 'pocket', 'bank_transfer', 'card', 'e_wallet', 'other'] as const
export const paymentMethodSchema = z.enum(PAYMENT_METHODS, { error: 'Phương thức không hợp lệ' })
export type PaymentMethod = z.infer<typeof paymentMethodSchema>

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Tiền mặt (bóp)',
  pocket: 'Tiền mặt (túi)',
  bank_transfer: 'Chuyển khoản',
  card: 'Thẻ',
  e_wallet: 'Ví điện tử',
  other: 'Khác',
}

export const transactionInputSchema = z.object({
  amount: amountSchema,
  type: txTypeSchema,
  categoryId: z.uuid('Vui lòng chọn danh mục'),
  note: optionalNote,
  paymentMethod: paymentMethodSchema.default('cash'),
  occurredAt: dateTimeSchema,
})
export type TransactionInput = z.input<typeof transactionInputSchema>
export type TransactionData = z.output<typeof transactionInputSchema>

export const transactionUpdateSchema = transactionInputSchema.partial()
export type TransactionUpdate = z.output<typeof transactionUpdateSchema>

export const transactionQuerySchema = z.object({
  month: monthSchema.optional(),
  from: dateTimeSchema.optional(),
  to: dateTimeSchema.optional(),
  type: txTypeSchema.optional(),
  categoryId: uuidSchema.optional(),
  paymentMethod: paymentMethodSchema.optional(),
  q: z.string().trim().max(100).optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
})
export type TransactionQuery = z.input<typeof transactionQuerySchema>

export type Transaction = {
  id: string
  amount: number
  type: TxType
  categoryId: string
  note: string | null
  paymentMethod: PaymentMethod
  occurredAt: string
  createdAt: string
  /** Số ảnh chứng từ đính kèm */
  attachmentCount: number
}
