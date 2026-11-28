import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { FormField } from '@/components/common/FormField'
import { MoneyInput } from '@/components/common/MoneyInput'
import { ResponsiveSheet } from '@/components/common/ResponsiveSheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { vi } from '@/lib/i18n/vi'
import { toDateInput } from '@/lib/month'
import { amountSchema } from '@/lib/schemas/common'
import { GOAL_EMOJIS, type Goal } from '@/lib/schemas/goal'
import { cn } from '@/lib/utils'
import { useSaveGoal } from './api'

const formSchema = z.object({
  name: z.string().trim().min(1, 'Vui lòng nhập tên mục tiêu').max(60, 'Tên tối đa 60 ký tự'),
  targetAmount: amountSchema,
  deadline: z.string(),
  emoji: z.string().min(1),
})
type FormValues = z.infer<typeof formSchema>

function GoalForm({ editing, onDone }: { editing: Goal | null; onDone: () => void }) {
  const save = useSaveGoal()
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: editing?.name ?? '',
      targetAmount: editing?.targetAmount ?? (undefined as unknown as number),
      deadline: editing?.deadline ?? '',
      emoji: editing?.emoji ?? '🎯',
    },
  })
  const { errors } = form.formState

  const submit = form.handleSubmit(async (v) => {
    try {
      await save.mutateAsync({
        id: editing?.id,
        input: { name: v.name, targetAmount: v.targetAmount, deadline: v.deadline || null, emoji: v.emoji },
      })
      toast.success(vi.common.saved)
      onDone()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : vi.common.errorGeneric)
    }
  })

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 pb-4">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">{vi.goals.emoji}</legend>
        <Controller
          control={form.control}
          name="emoji"
          render={({ field }) => (
            <div className="grid grid-cols-8 gap-1.5">
              {GOAL_EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  aria-label={e}
                  aria-pressed={field.value === e}
                  onClick={() => field.onChange(e)}
                  className={cn(
                    'flex aspect-square items-center justify-center rounded-lg border text-xl',
                    field.value === e ? 'border-primary bg-primary/10' : 'hover:bg-accent border-transparent',
                  )}
                >
                  {e}
                </button>
              ))}
            </div>
          )}
        />
      </fieldset>

      <FormField label={vi.goals.name} error={errors.name?.message}>
        <Input className="h-11" placeholder={vi.goals.namePlaceholder} maxLength={60} {...form.register('name')} />
      </FormField>

      <FormField label={vi.goals.target} error={errors.targetAmount?.message}>
        {(controlProps) => (
          <Controller
            control={form.control}
            name="targetAmount"
            render={({ field }) => (
              <MoneyInput
                {...controlProps}
                ref={field.ref}
                value={field.value}
                onChange={(v) => field.onChange(v ?? undefined)}
                onBlur={field.onBlur}
                placeholder="0"
                className="h-12 text-xl font-semibold"
              />
            )}
          />
        )}
      </FormField>

      <FormField label={vi.goals.deadline} hint={vi.goals.noDeadline + ' — để trống'}>
        <Input type="date" className="h-11" min={toDateInput(new Date())} {...form.register('deadline')} />
      </FormField>

      <Button type="submit" size="lg" className="h-11" disabled={save.isPending}>
        {save.isPending && <Loader2 className="animate-spin" />}
        {vi.common.save}
      </Button>
    </form>
  )
}

export function GoalSheet({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  editing: Goal | null
}) {
  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title={editing ? vi.goals.edit : vi.goals.add}>
      {open && <GoalForm key={editing?.id ?? 'new'} editing={editing} onDone={() => onOpenChange(false)} />}
    </ResponsiveSheet>
  )
}
