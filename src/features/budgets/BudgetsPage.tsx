import { Copy, Loader2, Plus, Wallet } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { MonthSwitcher } from '@/components/common/MonthSwitcher'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useCategoryMap } from '@/features/categories/api'
import { CategoryIcon } from '@/features/categories/icons'
import { vi } from '@/lib/i18n/vi'
import { currentMonth, shiftMonth } from '@/lib/month'
import type { BudgetStatus, BudgetWithUsage } from '@/lib/schemas/budget'
import { useBudgets, useCopyBudgets } from './api'
import { BudgetBar, BudgetFigures } from './BudgetProgress'
import { BudgetSheet } from './BudgetSheet'

const statusBadge: Record<BudgetStatus, { label: string; className: string }> = {
  ok: { label: vi.budgets.statusOk, className: 'bg-primary/10 text-primary' },
  warning: { label: vi.budgets.statusWarning, className: 'bg-warning/15 text-warning' },
  exceeded: { label: vi.budgets.statusExceeded, className: 'bg-expense/10 text-expense' },
}

export function BudgetsPage() {
  const [month, setMonth] = useState(currentMonth)
  const [sheet, setSheet] = useState<{ open: boolean; editing: BudgetWithUsage | null }>({ open: false, editing: null })
  const { data, isPending, isError, error, refetch } = useBudgets(month)
  const copy = useCopyBudgets()
  const categories = useCategoryMap()

  const items = data ?? []
  const total = items.find((b) => b.categoryId === null)
  const perCategory = items.filter((b) => b.categoryId !== null).sort((a, b) => b.ratio - a.ratio)

  const copyPrev = async () => {
    try {
      const res = await copy.mutateAsync({ from: shiftMonth(month, -1), to: month })
      toast.success(vi.budgets.copied(res.copied))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : vi.common.errorGeneric)
    }
  }

  const open = (editing: BudgetWithUsage | null) => setSheet({ open: true, editing })

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">{vi.budgets.title}</h1>
        <MonthSwitcher month={month} onChange={setMonth} />
      </div>

      {isPending ? (
        <ListSkeleton rows={4} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={Wallet}
            title={vi.budgets.emptyTitle}
            description={vi.budgets.emptyDesc}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => open(null)}>
                  <Plus />
                  {vi.budgets.add}
                </Button>
                <Button variant="outline" onClick={() => void copyPrev()} disabled={copy.isPending}>
                  {copy.isPending ? <Loader2 className="animate-spin" /> : <Copy />}
                  {vi.budgets.copyPrev}
                </Button>
              </div>
            }
          />
        </Card>
      ) : (
        <>
          {total && (
            <Card className="cursor-pointer" onClick={() => open(total)}>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="font-semibold">{vi.budgets.total}</p>
                  <Badge className={statusBadge[total.status].className}>{statusBadge[total.status].label}</Badge>
                </div>
                <BudgetBar ratio={total.ratio} status={total.status} className="h-3" />
                <BudgetFigures budget={total} />
              </CardContent>
            </Card>
          )}

          <Card className="gap-0 py-0">
            <ul className="divide-y">
              {perCategory.map((b) => {
                const cat = b.categoryId ? categories.get(b.categoryId) : undefined
                return (
                  <li key={b.id}>
                    <button
                      type="button"
                      onClick={() => open(b)}
                      className="hover:bg-accent/60 flex w-full items-center gap-3 px-4 py-3.5 text-left"
                    >
                      <CategoryIcon icon={cat?.icon ?? 'circle-ellipsis'} color={cat?.color ?? '#64748b'} />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-medium">{cat?.name ?? '—'}</span>
                          {b.status !== 'ok' && (
                            <Badge className={statusBadge[b.status].className}>{statusBadge[b.status].label}</Badge>
                          )}
                        </div>
                        <BudgetBar ratio={b.ratio} status={b.status} />
                        <BudgetFigures budget={b} />
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          </Card>

          <div className="flex flex-wrap gap-2">
            <Button onClick={() => open(null)}>
              <Plus />
              {vi.budgets.add}
            </Button>
            <Button variant="outline" onClick={() => void copyPrev()} disabled={copy.isPending}>
              {copy.isPending ? <Loader2 className="animate-spin" /> : <Copy />}
              {vi.budgets.copyPrev}
            </Button>
          </div>
        </>
      )}

      <BudgetSheet
        open={sheet.open}
        onOpenChange={(o) => setSheet((s) => ({ ...s, open: o }))}
        month={month}
        editing={sheet.editing}
        existing={items}
      />
    </section>
  )
}
