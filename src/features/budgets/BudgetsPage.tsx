import { ChevronRight, Copy, Loader2, Pencil, Plus, Wallet } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { MonthSwitcher } from '@/components/common/MonthSwitcher'
import { ErrorState, ListSkeleton } from '@/components/common/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useCategoryMap } from '@/features/categories/api'
import { CategoryIcon } from '@/features/categories/icons'
import { useMonthSummary } from '@/features/reports/api'
import { formatVND } from '@/lib/format'
import { vi } from '@/lib/i18n/vi'
import { currentMonth, monthLabel, shiftMonth } from '@/lib/month'
import type { BudgetStatus, BudgetWithUsage } from '@/lib/schemas/budget'
import { cn } from '@/lib/utils'
import { useBudgets, useCopyBudgets } from './api'
import { BudgetBar } from './BudgetProgress'
import { BudgetSheet, TOTAL } from './BudgetSheet'
import { budgetOutlook } from './outlook'

const statusBadge: Record<BudgetStatus, { label: string; className: string }> = {
  ok: { label: vi.budgets.statusOk, className: 'bg-primary/10 text-primary' },
  warning: { label: vi.budgets.statusWarning, className: 'bg-warning/15 text-warning' },
  exceeded: { label: vi.budgets.statusExceeded, className: 'bg-expense/10 text-expense' },
}

const leftColor: Record<BudgetStatus, string> = {
  ok: 'text-primary',
  warning: 'text-warning',
  exceeded: 'text-expense',
}

/** Thẻ lớn: tháng này đã trích bao nhiêu, đã chi bao nhiêu, còn được chi bao nhiêu (mỗi ngày). */
function TotalBudgetCard({
  budget,
  month,
  allocated,
  onEdit,
}: {
  budget: BudgetWithUsage
  month: string
  /** tổng tiền đã trích cho các danh mục */
  allocated: number
  onEdit: () => void
}) {
  const o = budgetOutlook(budget.limitAmount, budget.spent, month)
  const over = o.left < 0
  const unallocated = budget.limitAmount - allocated
  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-muted-foreground text-sm font-medium">{vi.budgets.monthBudget(monthLabel(month))}</p>
          <Badge className={statusBadge[budget.status].className}>{statusBadge[budget.status].label}</Badge>
        </div>

        <div>
          <p className="text-sm font-medium">
            {over ? vi.budgets.overBy : o.period === 'past' ? vi.budgets.leftOver : vi.budgets.canSpend}
          </p>
          <p className={cn('text-4xl font-bold tracking-tight tabular-nums', leftColor[budget.status])}>
            {formatVND(Math.abs(o.left))}
          </p>
          <p className="text-muted-foreground mt-1 text-sm">
            {o.perDay > 0
              ? vi.budgets.perDay(formatVND(o.perDay), o.daysLeft)
              : o.period === 'past'
                ? vi.budgets.monthEnded
                : null}
          </p>
        </div>

        <BudgetBar ratio={budget.ratio} status={budget.status} className="h-3" />

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-muted/60 rounded-lg px-3 py-2">
            <p className="text-muted-foreground text-xs">{vi.budgets.limitLabel}</p>
            <p className="font-semibold tabular-nums">{formatVND(budget.limitAmount)}</p>
          </div>
          <div className="bg-muted/60 rounded-lg px-3 py-2">
            <p className="text-muted-foreground text-xs">{vi.budgets.spentLabel}</p>
            <p className="font-semibold tabular-nums">{formatVND(budget.spent)}</p>
          </div>
        </div>

        {allocated > 0 && (
          <p className="text-muted-foreground text-xs">
            <span className="whitespace-nowrap">{vi.budgets.allocatedToCategories(formatVND(allocated))}</span>
            {' · '}
            <span className={cn('whitespace-nowrap', unallocated < 0 && 'text-expense')}>
              {unallocated >= 0
                ? vi.budgets.unallocated(formatVND(unallocated))
                : vi.budgets.overAllocated(formatVND(-unallocated))}
            </span>
          </p>
        )}

        <Button variant="outline" className="w-full" onClick={onEdit}>
          <Pencil />
          {vi.budgets.editAmount}
        </Button>
      </CardContent>
    </Card>
  )
}

/** Chưa trích tiền cho cả tháng → mời nhập một con số. */
function SetTotalCard({ month, onSet }: { month: string; onSet: () => void }) {
  const summary = useMonthSummary(month)
  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-start gap-3">
          <span className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-full">
            <Wallet className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="font-semibold">{vi.budgets.setTotalTitle}</p>
            <p className="text-muted-foreground text-sm">{vi.budgets.setTotalDesc}</p>
          </div>
        </div>
        {summary.data && summary.data.expense > 0 && (
          <p className="text-sm">{vi.budgets.spentThisMonth(formatVND(summary.data.expense))}</p>
        )}
        <Button className="w-full" onClick={onSet}>
          <Plus />
          {vi.budgets.setTotalCta}
        </Button>
      </CardContent>
    </Card>
  )
}

function CategoryBudgetRow({ budget, onEdit }: { budget: BudgetWithUsage; onEdit: () => void }) {
  const categories = useCategoryMap()
  const cat = budget.categoryId ? categories.get(budget.categoryId) : undefined
  const left = budget.limitAmount - budget.spent
  return (
    <button type="button" onClick={onEdit} className="hover:bg-accent/60 flex w-full items-center gap-3 px-4 py-3.5 text-left">
      <CategoryIcon icon={cat?.icon ?? 'circle-ellipsis'} color={cat?.color ?? '#64748b'} />
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate font-medium">{cat?.name ?? '—'}</span>
          <span className={cn('text-sm font-semibold whitespace-nowrap tabular-nums', leftColor[budget.status])}>
            {left >= 0 ? vi.budgets.remaining(formatVND(left)) : vi.budgets.over(formatVND(-left))}
          </span>
        </div>
        <BudgetBar ratio={budget.ratio} status={budget.status} />
        <p className="text-muted-foreground text-xs tabular-nums">
          {vi.budgets.rowFigures(formatVND(budget.limitAmount), formatVND(budget.spent))}
        </p>
      </div>
      <ChevronRight className="text-muted-foreground size-4 shrink-0" />
    </button>
  )
}

type SheetState = { open: boolean; editing: BudgetWithUsage | null; target?: string }

export function BudgetsPage() {
  const [month, setMonth] = useState(currentMonth)
  const [sheet, setSheet] = useState<SheetState>({ open: false, editing: null })
  const { data, isPending, isError, error, refetch } = useBudgets(month)
  const copy = useCopyBudgets()

  const items = data ?? []
  const total = items.find((b) => b.categoryId === null)
  const perCategory = items.filter((b) => b.categoryId !== null).sort((a, b) => b.ratio - a.ratio)
  const allocated = perCategory.reduce((s, b) => s + b.limitAmount, 0)

  const copyPrev = async () => {
    try {
      const res = await copy.mutateAsync({ from: shiftMonth(month, -1), to: month })
      toast.success(vi.budgets.copied(res.copied))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : vi.common.errorGeneric)
    }
  }

  const open = (editing: BudgetWithUsage | null, target?: string) => setSheet({ open: true, editing, target })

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
      ) : (
        <>
          {total ? (
            <TotalBudgetCard budget={total} month={month} allocated={allocated} onEdit={() => open(total)} />
          ) : (
            <SetTotalCard month={month} onSet={() => open(null, TOTAL)} />
          )}

          <div className="flex items-center justify-between gap-2 pt-2">
            <h2 className="font-semibold">{vi.budgets.byCategory}</h2>
            <Button size="sm" variant="ghost" className="text-primary" onClick={() => open(null)}>
              <Plus />
              {vi.budgets.addCategory}
            </Button>
          </div>

          {perCategory.length > 0 ? (
            <Card className="gap-0 py-0">
              <ul className="divide-y">
                {perCategory.map((b) => (
                  <li key={b.id}>
                    <CategoryBudgetRow budget={b} onEdit={() => open(b)} />
                  </li>
                ))}
              </ul>
            </Card>
          ) : (
            <p className="text-muted-foreground px-1 text-sm">{vi.budgets.byCategoryHint}</p>
          )}

          <Button variant="ghost" className="text-muted-foreground" onClick={() => void copyPrev()} disabled={copy.isPending}>
            {copy.isPending ? <Loader2 className="animate-spin" /> : <Copy />}
            {vi.budgets.copyPrev}
          </Button>
        </>
      )}

      <BudgetSheet
        open={sheet.open}
        onOpenChange={(o) => setSheet((s) => ({ ...s, open: o }))}
        month={month}
        editing={sheet.editing}
        initialTarget={sheet.target}
        existing={items}
      />
    </section>
  )
}
