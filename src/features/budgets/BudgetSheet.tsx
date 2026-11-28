import { Loader2, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { FormField } from '@/components/common/FormField'
import { MoneyInput } from '@/components/common/MoneyInput'
import { ResponsiveSheet } from '@/components/common/ResponsiveSheet'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useCategories, useCategoryMap } from '@/features/categories/api'
import { CategoryIcon } from '@/features/categories/icons'
import { announceBudgetAlerts } from '@/features/transactions/api'
import { vi } from '@/lib/i18n/vi'
import { amountSchema } from '@/lib/schemas/common'
import type { BudgetWithUsage } from '@/lib/schemas/budget'
import { useCreateBudget, useDeleteBudget, useUpdateBudget } from './api'

const TOTAL = '__total__'

type Props = {
  open: boolean
  onOpenChange: (o: boolean) => void
  month: string
  editing: BudgetWithUsage | null
  existing: BudgetWithUsage[]
}

function BudgetForm({ month, editing, existing, onDone }: Omit<Props, 'open' | 'onOpenChange'> & { onDone: () => void }) {
  const categories = useCategories()
  const catMap = useCategoryMap()
  const create = useCreateBudget()
  const update = useUpdateBudget()
  const remove = useDeleteBudget()
  const [confirm, setConfirm] = useState(false)

  const used = new Set(existing.map((b) => b.categoryId ?? TOTAL))
  const options = [
    { value: TOTAL, label: vi.budgets.total },
    ...(categories.data ?? [])
      .filter((c) => c.type === 'expense')
      .map((c) => ({ value: c.id, label: c.name })),
  ].filter((o) => !used.has(o.value))

  const [target, setTarget] = useState<string>(editing ? (editing.categoryId ?? TOTAL) : (options[0]?.value ?? TOTAL))
  const [limit, setLimit] = useState<number | null>(editing?.limitAmount ?? null)
  const [error, setError] = useState<string | null>(null)
  const pending = create.isPending || update.isPending

  const nameOf = (id: string | null) => (id ? (catMap.get(id)?.name ?? '') : vi.budgets.total)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = amountSchema.safeParse(limit ?? undefined)
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? vi.common.errorGeneric)
    setError(null)
    try {
      const res = editing
        ? await update.mutateAsync({ id: editing.id, limitAmount: parsed.data })
        : await create.mutateAsync({ categoryId: target === TOTAL ? null : target, month, limitAmount: parsed.data })
      toast.success(vi.common.saved)
      announceBudgetAlerts(res.alerts, nameOf)
      onDone()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : vi.common.errorGeneric)
    }
  }

  const doDelete = async () => {
    if (!editing) return
    try {
      await remove.mutateAsync(editing.id)
      toast.success(vi.common.deleted)
      onDone()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : vi.common.errorGeneric)
    }
  }

  const editingCat = editing?.categoryId ? catMap.get(editing.categoryId) : null

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="grid gap-4 pb-4">
      <FormField label={vi.budgets.category} hint={target === TOTAL ? vi.budgets.totalHint : undefined}>
        {(controlProps) =>
          editing ? (
            <div {...controlProps} className="bg-muted flex h-11 items-center gap-2 rounded-md px-3">
              {editingCat && <CategoryIcon icon={editingCat.icon} color={editingCat.color} size="sm" />}
              <span className="font-medium">{nameOf(editing.categoryId)}</span>
            </div>
          ) : options.length === 0 ? (
            <p {...controlProps} className="text-muted-foreground text-sm">
              {vi.budgets.allCategoriesUsed}
            </p>
          ) : (
            <Select value={target} onValueChange={setTarget}>
              <SelectTrigger {...controlProps} className="h-11 w-full data-[size=default]:h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {options.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )
        }
      </FormField>

      <FormField label={vi.budgets.limit} error={error ?? undefined}>
        {(controlProps) => (
          <MoneyInput {...controlProps} value={limit} onChange={setLimit} placeholder="0" className="h-12 text-xl font-semibold" />
        )}
      </FormField>

      <div className="flex gap-2 pt-1">
        {editing && (
          <Button type="button" variant="outline" size="lg" className="h-11" aria-label={vi.common.delete} onClick={() => setConfirm(true)}>
            <Trash2 className="text-destructive" />
          </Button>
        )}
        <Button type="submit" size="lg" className="h-11 flex-1" disabled={pending || (!editing && options.length === 0)}>
          {pending && <Loader2 className="animate-spin" />}
          {vi.common.save}
        </Button>
      </div>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={vi.budgets.deleteConfirmTitle}
        confirmLabel={vi.common.delete}
        onConfirm={() => void doDelete()}
      />
    </form>
  )
}

export function BudgetSheet({ open, onOpenChange, ...rest }: Props) {
  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title={rest.editing ? vi.budgets.edit : vi.budgets.add}>
      {open && <BudgetForm key={rest.editing?.id ?? 'new'} {...rest} onDone={() => onOpenChange(false)} />}
    </ResponsiveSheet>
  )
}
