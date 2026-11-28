import { formatPercent, formatVND } from '@/lib/format'
import { vi } from '@/lib/i18n/vi'
import type { BudgetStatus, BudgetWithUsage } from '@/lib/schemas/budget'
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

export function BudgetFigures({ budget }: { budget: BudgetWithUsage }) {
  const left = budget.limitAmount - budget.spent
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-sm">
      <span className="text-muted-foreground whitespace-nowrap tabular-nums">
        {vi.budgets.spentOf(formatVND(budget.spent), formatVND(budget.limitAmount))}
      </span>
      <span
        className={cn(
          'font-medium whitespace-nowrap tabular-nums',
          budget.status === 'exceeded' && 'text-expense',
          budget.status === 'warning' && 'text-warning',
        )}
      >
        {left >= 0 ? vi.budgets.remaining(formatVND(left)) : vi.budgets.over(formatVND(-left))}
        <span className="text-muted-foreground ml-1.5 text-xs font-normal">({formatPercent(budget.ratio, 0)})</span>
      </span>
    </div>
  )
}
