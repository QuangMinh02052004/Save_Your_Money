import { formatVND } from '@/lib/format'
import type { TxType } from '@/lib/schemas/common'
import { cn } from '@/lib/utils'

/** Số tiền có dấu +/- và màu theo loại thu/chi */
export function AmountText({ amount, type, className }: { amount: number; type?: TxType; className?: string }) {
  const sign = type === 'income' ? '+' : type === 'expense' ? '−' : ''
  return (
    <span
      className={cn(
        'font-semibold tabular-nums whitespace-nowrap',
        type === 'income' && 'text-income',
        type === 'expense' && 'text-foreground',
        className,
      )}
    >
      {sign}
      {formatVND(amount)}
    </span>
  )
}
