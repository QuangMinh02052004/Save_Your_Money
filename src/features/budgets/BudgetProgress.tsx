import type { BudgetStatus } from '@/lib/schemas/budget'
import { cn } from '@/lib/utils'

const barColor: Record<BudgetStatus, string> = {
  ok: 'bg-primary',
  warning: 'bg-warning',
  exceeded: 'bg-expense',
}

export function BudgetBar({ ratio, status, className }: { ratio: number; status: BudgetStatus; className?: string }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(ratio * 100)}
      className={cn('bg-muted h-2 overflow-hidden rounded-full', className)}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-500', barColor[status])}
        style={{ width: `${Math.min(1, ratio) * 100}%` }}
      />
    </div>
  )
}
