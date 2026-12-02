import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { MoneyInput } from '@/components/common/MoneyInput'
import { ResponsiveSheet } from '@/components/common/ResponsiveSheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatVND } from '@/lib/format'
import { vi } from '@/lib/i18n/vi'
import { amountSchema } from '@/lib/schemas/common'
import { forecastGoal, type Goal } from '@/lib/schemas/goal'
import { isTouchDevice } from '@/lib/platform'
import { useAddDeposit } from './api'

function DepositForm({ goal, onDone }: { goal: Goal; onDone: () => void }) {
  const add = useAddDeposit()
  const remaining = forecastGoal(goal).remaining
  const [amount, setAmount] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const quick = [100_000, 500_000, 1_000_000, remaining].filter((v, i, a) => v > 0 && a.indexOf(v) === i)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = amountSchema.safeParse(amount ?? undefined)
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? vi.common.errorGeneric)
    setError(null)
    try {
      const res = await add.mutateAsync({ goalId: goal.id, input: { amount: parsed.data, note: note.trim() || null } })
      toast.success(forecastGoal(res.goal).completed ? `${vi.goals.completed} ${goal.emoji}` : vi.goals.deposited)
      onDone()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : vi.common.errorGeneric)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="grid gap-4 pb-4">
      <FormField label={vi.goals.depositAmount} error={error ?? undefined} hint={vi.goals.remaining(formatVND(remaining))}>
        {(p) => <MoneyInput {...p} value={amount} onChange={setAmount} placeholder="0" autoFocus={!isTouchDevice()} className="h-12 text-xl font-semibold" />}
      </FormField>
      <div className="flex flex-wrap gap-2">
        {quick.map((v) => (
          <Button key={v} type="button" variant="outline" size="sm" onClick={() => setAmount(v)}>
            {formatVND(v)}
          </Button>
        ))}
      </div>
      <FormField label={vi.goals.depositNote}>
        <Input className="h-11" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
      </FormField>
      <Button type="submit" size="lg" className="h-11" disabled={add.isPending}>
        {add.isPending && <Loader2 className="animate-spin" />}
        {vi.goals.deposit}
      </Button>
    </form>
  )
}

export function DepositSheet({ goal, onOpenChange }: { goal: Goal | null; onOpenChange: (o: boolean) => void }) {
  return (
    <ResponsiveSheet open={Boolean(goal)} onOpenChange={onOpenChange} title={goal ? vi.goals.depositTitle(goal.name) : ''}>
      {goal && <DepositForm key={goal.id} goal={goal} onDone={() => onOpenChange(false)} />}
    </ResponsiveSheet>
  )
}
