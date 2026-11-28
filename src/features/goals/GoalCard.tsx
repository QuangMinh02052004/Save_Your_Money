import { CalendarClock, Plus, TrendingUp } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { formatDate, formatPercent, formatVND } from '@/lib/format'
import { vi } from '@/lib/i18n/vi'
import { forecastGoal, type Goal } from '@/lib/schemas/goal'
import { cn } from '@/lib/utils'

export function GoalProgress({ percent, completed }: { percent: number; completed: boolean }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent * 100)}
      className="bg-muted h-2.5 overflow-hidden rounded-full"
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-500', completed ? 'bg-income' : 'bg-primary')}
        style={{ width: `${percent * 100}%` }}
      />
    </div>
  )
}

export function GoalStatusBadge({ goal }: { goal: Goal }) {
  const f = forecastGoal(goal)
  if (f.completed) return <Badge className="bg-income/15 text-income">{vi.goals.completed}</Badge>
  if (f.overdue) return <Badge className="bg-expense/10 text-expense">{vi.goals.overdue}</Badge>
  if (f.onTrack === true) return <Badge className="bg-primary/10 text-primary">{vi.goals.onTrack}</Badge>
  if (f.onTrack === false) return <Badge className="bg-warning/15 text-warning">{vi.goals.behind}</Badge>
  return null
}

export function GoalCard({ goal, onOpen, onDeposit }: { goal: Goal; onOpen: () => void; onDeposit: () => void }) {
  const f = forecastGoal(goal)
  return (
    <Card className="gap-0 py-0">
      <button type="button" onClick={onOpen} className="w-full text-left">
        <CardContent className="space-y-3 pt-5 pb-3">
          <div className="flex items-start gap-3">
            <span className="bg-muted flex size-12 shrink-0 items-center justify-center rounded-xl text-2xl" aria-hidden>
              {goal.emoji}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <p className="truncate font-semibold">{goal.name}</p>
                <GoalStatusBadge goal={goal} />
              </div>
              <p className="text-muted-foreground text-sm tabular-nums">
                {vi.goals.saved(formatVND(goal.savedAmount), formatVND(goal.targetAmount))}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <GoalProgress percent={f.percent} completed={f.completed} />
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold tabular-nums">{formatPercent(f.percent, 0)}</span>
              {!f.completed && (
                <span className="text-muted-foreground tabular-nums">{vi.goals.remaining(formatVND(f.remaining))}</span>
              )}
            </div>
          </div>

          {!f.completed && (
            <div className="text-muted-foreground space-y-1 text-sm">
              <p className="flex items-center gap-1.5">
                <TrendingUp className="size-4 shrink-0" />
                {f.eta ? vi.goals.etaOn(formatDate(f.eta)) : vi.goals.etaNone}
              </p>
              {goal.deadline && (
                <p className="flex items-center gap-1.5">
                  <CalendarClock className="size-4 shrink-0" />
                  <span>
                    {formatDate(goal.deadline)}
                    {f.daysLeft !== null && f.daysLeft >= 0 && ` · ${vi.goals.daysLeft(f.daysLeft)}`}
                  </span>
                </p>
              )}
              {f.onTrack === false && f.requiredPerMonth && (
                <p className="text-warning font-medium">{vi.goals.needPerMonth(formatVND(f.requiredPerMonth))}</p>
              )}
            </div>
          )}
        </CardContent>
      </button>
      {!f.completed && (
        <div className="border-t px-4 py-2.5">
          <Button variant="ghost" size="sm" className="text-primary w-full" onClick={onDeposit}>
            <Plus />
            {vi.goals.deposit}
          </Button>
        </div>
      )}
    </Card>
  )
}
