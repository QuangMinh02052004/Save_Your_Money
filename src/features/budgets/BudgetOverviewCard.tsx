import { ChevronRight, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatVND } from '@/lib/format'
import { vi } from '@/lib/i18n/vi'
import { cn } from '@/lib/utils'
import { useBudgets } from './api'
import { BudgetBar } from './BudgetProgress'
import { budgetOutlook } from './outlook'

function TotalLeft({ limit, spent, month }: { limit: number; spent: number; month: string }) {
  const o = budgetOutlook(limit, spent, month)
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <p className="text-sm">
        {o.left < 0 ? vi.budgets.overBy : vi.budgets.canSpend}{' '}
        <span className={cn('text-lg font-bold tabular-nums', o.left < 0 ? 'text-expense' : 'text-primary')}>
          {formatVND(Math.abs(o.left))}
        </span>
      </p>
      {o.perDay > 0 && <p className="text-muted-foreground text-xs">≈ {formatVND(o.perDay)} / ngày</p>}
    </div>
  )
}

/** Lối vào trang Ngân sách trên mobile (bottom tab chỉ có 5 mục). */
export function BudgetOverviewCard({ month }: { month: string }) {
  const { data, isPending } = useBudgets(month)
  const total = data?.find((b) => b.categoryId === null)
  const count = data?.length ?? 0

  return (
    <Link to="/budgets" className="block">
      <Card className="hover:bg-accent/40 py-4 transition-colors">
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2">
            <Wallet className="text-primary size-5" />
            <p className="flex-1 font-semibold">{vi.budgets.title}</p>
            <ChevronRight className="text-muted-foreground size-4" />
          </div>
          {isPending ? (
            <Skeleton className="h-2 w-full" />
          ) : total ? (
            <>
              <TotalLeft limit={total.limitAmount} spent={total.spent} month={month} />
              <BudgetBar ratio={total.ratio} status={total.status} />
              <p className="text-muted-foreground text-xs tabular-nums">
                {vi.budgets.rowFigures(formatVND(total.limitAmount), formatVND(total.spent))}
              </p>
            </>
          ) : (
            <p className="text-muted-foreground text-sm">
              {count > 0 ? `Đã trích tiền cho ${count} danh mục` : vi.budgets.emptyDesc}
            </p>
          )}
        </CardContent>
      </Card>
    </Link>
  )
}
