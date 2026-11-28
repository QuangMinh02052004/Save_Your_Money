import { Pencil, Plus, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { ResponsiveSheet } from '@/components/common/ResponsiveSheet'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { formatDate, formatPercent, formatVND } from '@/lib/format'
import { vi } from '@/lib/i18n/vi'
import { forecastGoal, type Goal } from '@/lib/schemas/goal'
import { useDeleteDeposit, useDeleteGoal, useGoalDeposits } from './api'
import { GoalProgress, GoalStatusBadge } from './GoalCard'

type Props = {
  goal: Goal | null
  onOpenChange: (o: boolean) => void
  onEdit: (g: Goal) => void
  onDeposit: (g: Goal) => void
}

function Detail({ goal, onClose, onEdit, onDeposit }: { goal: Goal; onClose: () => void } & Omit<Props, 'goal' | 'onOpenChange'>) {
  const deposits = useGoalDeposits(goal.id)
  const removeGoal = useDeleteGoal()
  const removeDeposit = useDeleteDeposit()
  const [confirmGoal, setConfirmGoal] = useState(false)
  const [confirmDeposit, setConfirmDeposit] = useState<string | null>(null)
  const f = forecastGoal(goal)

  const run = async (fn: () => Promise<unknown>, after?: () => void) => {
    try {
      await fn()
      toast.success(vi.common.deleted)
      after?.()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : vi.common.errorGeneric)
    }
  }

  return (
    <div className="space-y-5 pb-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-2xl font-bold tabular-nums">{formatPercent(f.percent, 0)}</p>
          <GoalStatusBadge goal={goal} />
        </div>
        <GoalProgress percent={f.percent} completed={f.completed} />
        <p className="text-muted-foreground text-sm tabular-nums">
          {vi.goals.saved(formatVND(goal.savedAmount), formatVND(goal.targetAmount))}
        </p>
      </div>

      <div className="flex gap-2">
        {!f.completed && (
          <Button className="flex-1" onClick={() => onDeposit(goal)}>
            <Plus />
            {vi.goals.deposit}
          </Button>
        )}
        <Button variant="outline" onClick={() => onEdit(goal)}>
          <Pencil />
          {vi.common.edit}
        </Button>
        <Button variant="outline" size="icon" aria-label={vi.common.delete} onClick={() => setConfirmGoal(true)}>
          <Trash2 className="text-destructive" />
        </Button>
      </div>

      <section>
        <h3 className="mb-2 text-sm font-semibold">{vi.goals.history}</h3>
        {deposits.isPending ? (
          <ListSkeleton rows={3} />
        ) : deposits.isError ? (
          <ErrorState error={deposits.error} onRetry={() => void deposits.refetch()} />
        ) : deposits.data.length === 0 ? (
          <EmptyState title={vi.goals.noHistory} className="py-6" />
        ) : (
          <ul className="divide-y rounded-lg border">
            {deposits.data.map((d) => (
              <li key={d.id} className="flex items-center gap-3 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-income font-semibold tabular-nums">+{formatVND(d.amount)}</p>
                  <p className="text-muted-foreground truncate text-xs">
                    {formatDate(d.depositedAt)}
                    {d.note && ` · ${d.note}`}
                  </p>
                </div>
                <Button variant="ghost" size="icon-sm" aria-label={vi.common.delete} onClick={() => setConfirmDeposit(d.id)}>
                  <X className="text-muted-foreground" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={confirmGoal}
        onOpenChange={setConfirmGoal}
        title={vi.goals.deleteConfirmTitle(goal.name)}
        description={vi.goals.deleteConfirmDesc}
        confirmLabel={vi.common.delete}
        onConfirm={() => void run(() => removeGoal.mutateAsync(goal.id), onClose)}
      />
      <ConfirmDialog
        open={Boolean(confirmDeposit)}
        onOpenChange={(o) => !o && setConfirmDeposit(null)}
        title={vi.goals.deleteDepositTitle}
        description={vi.goals.deleteDepositDesc}
        confirmLabel={vi.common.delete}
        onConfirm={() =>
          confirmDeposit &&
          void run(() => removeDeposit.mutateAsync({ goalId: goal.id, depositId: confirmDeposit }), () => setConfirmDeposit(null))
        }
      />
    </div>
  )
}

export function GoalDetailSheet({ goal, onOpenChange, ...rest }: Props) {
  return (
    <ResponsiveSheet
      open={Boolean(goal)}
      onOpenChange={onOpenChange}
      title={goal ? `${goal.emoji} ${goal.name}` : ''}
      description={goal?.deadline ? `${vi.goals.deadline}: ${formatDate(goal.deadline)}` : undefined}
    >
      {goal && <Detail key={goal.id} goal={goal} onClose={() => onOpenChange(false)} {...rest} />}
    </ResponsiveSheet>
  )
}
