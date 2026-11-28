import { ChevronRight, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { vi } from '@/lib/i18n/vi'
import { useBudgets } from './api'
import { BudgetBar, BudgetFigures } from './BudgetProgress'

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
              <BudgetBar ratio={total.ratio} status={total.status} />
              <BudgetFigures budget={total} />
            </>
          ) : (
            <p className="text-muted-foreground text-sm">
              {count > 0 ? `${count} danh mục có hạn mức` : vi.budgets.emptyDesc}
            </p>
          )}
        </CardContent>
      </Card>
    </Link>
  )
}
