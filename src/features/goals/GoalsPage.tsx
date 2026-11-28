import { Plus, Target } from 'lucide-react'
import { useState } from 'react'
import { EmptyState, ErrorState } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatPercent, formatVND } from '@/lib/format'
import { vi } from '@/lib/i18n/vi'
import { forecastGoal, type Goal } from '@/lib/schemas/goal'
import { useGoals } from './api'
import { DepositSheet } from './DepositSheet'
import { GoalCard } from './GoalCard'
import { GoalDetailSheet } from './GoalDetailSheet'
import { GoalSheet } from './GoalSheet'

export function GoalsPage() {
  const { data, isPending, isError, error, refetch } = useGoals()
  const [editor, setEditor] = useState<{ open: boolean; goal: Goal | null }>({ open: false, goal: null })
  const [detailId, setDetailId] = useState<string | null>(null)
  const [depositId, setDepositId] = useState<string | null>(null)

  const goals = data ?? []
  // luôn lấy bản mới nhất từ cache (sau khi nạp tiền)
  const detail = goals.find((g) => g.id === detailId) ?? null
  const depositGoal = goals.find((g) => g.id === depositId) ?? null

  const active = goals.filter((g) => !forecastGoal(g).completed)
  const done = goals.filter((g) => forecastGoal(g).completed)
  const totalSaved = goals.reduce((s, g) => s + g.savedAmount, 0)
  const totalTarget = goals.reduce((s, g) => s + g.targetAmount, 0)

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">{vi.nav.goals}</h1>
        {goals.length > 0 && (
          <Button onClick={() => setEditor({ open: true, goal: null })}>
            <Plus />
            {vi.goals.add}
          </Button>
        )}
      </div>

      {isPending ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 2 }, (_, i) => (
            <Skeleton key={i} className="h-56 rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : goals.length === 0 ? (
        <Card>
          <EmptyState
            icon={Target}
            title={vi.goals.emptyTitle}
            description={vi.goals.emptyDesc}
            action={
              <Button onClick={() => setEditor({ open: true, goal: null })}>
                <Plus />
                {vi.goals.add}
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <Card className="flex-row items-center justify-between px-5 py-4">
            <div>
              <p className="text-muted-foreground text-xs">Đã tiết kiệm cho {goals.length} mục tiêu</p>
              <p className="text-lg font-semibold tabular-nums">{formatVND(totalSaved)}</p>
            </div>
            <p className="text-primary text-2xl font-bold tabular-nums">
              {formatPercent(totalTarget > 0 ? totalSaved / totalTarget : 0, 0)}
            </p>
          </Card>
          <div className="grid gap-4 md:grid-cols-2">
            {[...active, ...done].map((g) => (
              <GoalCard key={g.id} goal={g} onOpen={() => setDetailId(g.id)} onDeposit={() => setDepositId(g.id)} />
            ))}
          </div>
        </>
      )}

      <GoalSheet open={editor.open} editing={editor.goal} onOpenChange={(o) => setEditor((s) => ({ ...s, open: o }))} />
      <DepositSheet goal={depositGoal} onOpenChange={(o) => !o && setDepositId(null)} />
      <GoalDetailSheet
        goal={detail}
        onOpenChange={(o) => !o && setDetailId(null)}
        onEdit={(g) => {
          setDetailId(null)
          setEditor({ open: true, goal: g })
        }}
        onDeposit={(g) => {
          setDetailId(null)
          setDepositId(g.id)
        }}
      />
    </section>
  )
}
