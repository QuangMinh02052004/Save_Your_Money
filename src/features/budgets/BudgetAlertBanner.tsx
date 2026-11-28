import { AlertTriangle, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCategoryMap } from '@/features/categories/api'
import { formatPercent, formatVND } from '@/lib/format'
import { vi } from '@/lib/i18n/vi'
import { useBudgets } from './api'
import { BudgetBar } from './BudgetProgress'

/** Banner trong app (web + Android) cho ngân sách đã ≥ 80% trong tháng đang xem. */
export function BudgetAlertBanner({ month }: { month: string }) {
  const { data } = useBudgets(month)
  const categories = useCategoryMap()
  const flagged = (data ?? []).filter((b) => b.status !== 'ok').sort((a, b) => b.ratio - a.ratio)
  if (flagged.length === 0) return null

  const exceeded = flagged.some((b) => b.status === 'exceeded')
  const name = (id: string | null) => (id ? (categories.get(id)?.name ?? '—') : vi.budgets.total)

  return (
    <Link
      to="/budgets"
      role="alert"
      className={
        exceeded
          ? 'border-expense/30 bg-expense/5 block rounded-xl border p-4'
          : 'border-warning/40 bg-warning/10 block rounded-xl border p-4'
      }
    >
      <div className="mb-3 flex items-center gap-2">
        <AlertTriangle className={exceeded ? 'text-expense size-5' : 'text-warning size-5'} />
        <p className="flex-1 font-semibold">{vi.budgets.alertBannerTitle}</p>
        <ChevronRight className="text-muted-foreground size-4" />
      </div>
      <ul className="space-y-2.5">
        {flagged.slice(0, 3).map((b) => (
          <li key={b.id} className="space-y-1">
            <p className="text-sm">
              {b.status === 'exceeded'
                ? vi.budgets.alertExceeded(name(b.categoryId), formatVND(b.spent - b.limitAmount))
                : vi.budgets.alertWarning(name(b.categoryId), formatPercent(b.ratio, 0))}
            </p>
            <BudgetBar ratio={b.ratio} status={b.status} className="h-1.5" />
          </li>
        ))}
      </ul>
    </Link>
  )
}
