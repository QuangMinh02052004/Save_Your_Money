import { zodResolver } from '@hookform/resolvers/zod'
import { Check, Loader2 } from 'lucide-react'
import { useEffect } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { ResponsiveSheet } from '@/components/common/ResponsiveSheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { vi } from '@/lib/i18n/vi'
import {
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  categoryCreateSchema,
  type Category,
  type CategoryCreateInput,
} from '@/lib/schemas/category'
import type { TxType } from '@/lib/schemas/common'
import { cn } from '@/lib/utils'
import { useSaveCategory } from './api'
import { CategoryIcon, ICONS } from './icons'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing: Category | null
  type: TxType
}

export function CategorySheet({ open, onOpenChange, editing, type }: Props) {
  const save = useSaveCategory()
  const form = useForm<CategoryCreateInput>({
    resolver: zodResolver(categoryCreateSchema),
    defaultValues: { name: '', type, icon: 'circle-ellipsis', color: CATEGORY_COLORS[0] },
  })

  useEffect(() => {
    if (!open) return
    form.reset(
      editing
        ? { name: editing.name, type: editing.type, icon: editing.icon, color: editing.color }
        : { name: '', type, icon: type === 'income' ? 'wallet' : 'shopping-bag', color: CATEGORY_COLORS[6] },
    )
  }, [open, editing, type, form])

  const icon = useWatch({ control: form.control, name: 'icon' })
  const color = useWatch({ control: form.control, name: 'color' })

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const { type: _t, ...update } = values
      await save.mutateAsync(editing ? { id: editing.id, input: update } : { input: values })
      toast.success(vi.common.saved)
      onOpenChange(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : vi.common.errorGeneric)
    }
  })

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? vi.categories.edit : vi.categories.add}
      description={type === 'income' ? vi.tx.income : vi.tx.expense}
    >
      <form onSubmit={onSubmit} className="grid gap-5 pb-4">
        <div className="flex items-center gap-3">
          <CategoryIcon icon={icon} color={color} size="lg" />
          <FormField label={vi.categories.name} error={form.formState.errors.name?.message} className="flex-1">
            <Input className="h-11" maxLength={40} {...form.register('name')} />
          </FormField>
        </div>

        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">{vi.categories.icon}</legend>
          <Controller
            control={form.control}
            name="icon"
            render={({ field }) => (
              <div className="grid grid-cols-7 gap-2">
                {CATEGORY_ICONS.map((name) => {
                  const Icon = ICONS[name]
                  const selected = field.value === name
                  return (
                    <button
                      key={name}
                      type="button"
                      aria-label={name}
                      aria-pressed={selected}
                      onClick={() => field.onChange(name)}
                      className={cn(
                        'flex aspect-square items-center justify-center rounded-lg border transition-colors',
                        selected ? 'border-primary bg-primary/10 text-primary' : 'hover:bg-accent',
                      )}
                    >
                      <Icon className="size-5" />
                    </button>
                  )
                })}
              </div>
            )}
          />
        </fieldset>

        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">{vi.categories.color}</legend>
          <Controller
            control={form.control}
            name="color"
            render={({ field }) => (
              <div className="grid grid-cols-8 gap-2">
                {CATEGORY_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={c}
                    aria-pressed={field.value === c}
                    onClick={() => field.onChange(c)}
                    className="flex aspect-square items-center justify-center rounded-full text-white"
                    style={{ backgroundColor: c }}
                  >
                    {field.value === c && <Check className="size-4" />}
                  </button>
                ))}
              </div>
            )}
          />
        </fieldset>

        <Button type="submit" size="lg" className="h-11" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" />}
          {vi.common.save}
        </Button>
      </form>
    </ResponsiveSheet>
  )
}
