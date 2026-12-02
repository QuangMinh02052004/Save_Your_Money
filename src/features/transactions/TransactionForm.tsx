import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, Settings2, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { FormField } from '@/components/common/FormField'
import { MoneyInput } from '@/components/common/MoneyInput'
import { WalletPicker } from '@/components/common/WalletPicker'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { useAttachments } from '@/features/attachments/api'
import { AttachmentField } from '@/features/attachments/AttachmentField'
import { useCategories } from '@/features/categories/api'
import { CategoryIcon } from '@/features/categories/icons'
import { vi } from '@/lib/i18n/vi'
import type { LocalImage } from '@/lib/image/process'
import { dateTimeInputToIso, timeLabel, toDateInput } from '@/lib/month'
import { isTouchDevice } from '@/lib/platform'
import { walletOf, type Wallet } from '@/lib/schemas/balance'
import { amountSchema, dateOnlySchema, txTypeSchema, type TxType } from '@/lib/schemas/common'
import {
  paymentMethodSchema,
  type PaymentMethod,
  type Transaction,
  type TransactionInput,
} from '@/lib/schemas/transaction'
import { cn } from '@/lib/utils'

const formSchema = z
  .object({
    type: txTypeSchema,
    amount: amountSchema,
    categoryId: z.string().min(1, 'Vui lòng chọn danh mục'),
    date: dateOnlySchema,
    time: z.string().regex(/^\d{2}:\d{2}$/, 'Giờ không hợp lệ'),
    paymentMethod: paymentMethodSchema,
    note: z.string().max(500, 'Ghi chú tối đa 500 ký tự'),
  })
  // cho phép lệch 1 phút (form mở từ phút trước)
  .refine((v) => new Date(dateTimeInputToIso(v.date, v.time)).getTime() <= Date.now() + 60_000, {
    message: vi.tx.futureTime,
    path: ['time'],
  })
type FormValues = z.infer<typeof formSchema>

const LAST_METHOD_KEY = 'stk-last-payment-method'
/** Giao dịch mới dùng lại phương thức lần trước (người hay chuyển khoản không phải chọn lại mỗi lần). */
function lastPaymentMethod(): PaymentMethod {
  try {
    const v = paymentMethodSchema.safeParse(localStorage.getItem(LAST_METHOD_KEY))
    return v.success ? v.data : 'cash'
  } catch {
    return 'cash'
  }
}

export type AttachmentChanges = { added: LocalImage[]; removed: string[] }

type Props = {
  editing: Transaction | null
  defaultType: TxType
  submitting: boolean
  deleting?: boolean
  onSubmit: (input: TransactionInput, attachments: AttachmentChanges) => void
  onDelete?: () => void
}

export function TransactionForm({ editing, defaultType, submitting, deleting, onSubmit, onDelete }: Props) {
  const categories = useCategories()
  const originalDate = editing ? toDateInput(new Date(editing.occurredAt)) : null
  const originalTime = editing ? timeLabel(new Date(editing.occurredAt)) : null
  const existingQuery = useAttachments(editing && editing.attachmentCount > 0 ? editing.id : null)
  const [added, setAdded] = useState<LocalImage[]>([])
  const [removed, setRemoved] = useState<string[]>([])
  const existing = (existingQuery.data ?? []).filter((a) => !removed.includes(a.id))

  // giải phóng ảnh xem trước khi đóng form
  const addedRef = useRef(added)
  useEffect(() => {
    addedRef.current = added
  }, [added])
  useEffect(() => () => addedRef.current.forEach((img) => URL.revokeObjectURL(img.url)), [])

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: editing
      ? {
          type: editing.type,
          amount: editing.amount,
          categoryId: editing.categoryId,
          date: originalDate ?? toDateInput(new Date()),
          time: originalTime ?? timeLabel(new Date()),
          paymentMethod: editing.paymentMethod,
          note: editing.note ?? '',
        }
      : {
          type: defaultType,
          // react-hook-form cần giá trị ban đầu; zod sẽ báo lỗi nếu chưa nhập
          amount: undefined as unknown as number,
          categoryId: '',
          date: toDateInput(new Date()),
          time: timeLabel(new Date()),
          paymentMethod: lastPaymentMethod(),
          note: '',
        },
  })
  const { errors } = form.formState
  const type = useWatch({ control: form.control, name: 'type' })
  const method = useWatch({ control: form.control, name: 'paymentMethod' })
  const options = (categories.data ?? []).filter((c) => c.type === type)

  /** Đổi nguồn tiền; giữ chi tiết cũ (thẻ, ví điện tử…) nếu giao dịch đang sửa vốn trả qua tài khoản. */
  const pickWallet = (w: Wallet) => {
    if (w === walletOf(method)) return
    const keepBank = editing && walletOf(editing.paymentMethod) === 'bank' ? editing.paymentMethod : 'bank_transfer'
    form.setValue('paymentMethod', w === 'cash' ? 'cash' : w === 'pocket' ? 'pocket' : keepBank)
  }

  const switchType = (next: TxType) => {
    if (next === type) return
    form.setValue('type', next)
    form.setValue('categoryId', '')
  }

  const submit = form.handleSubmit((v) => {
    // Giữ nguyên thời điểm gốc khi sửa mà không đổi ngày / giờ
    const occurredAt =
      editing && v.date === originalDate && v.time === originalTime
        ? editing.occurredAt
        : dateTimeInputToIso(v.date, v.time)
    if (!editing) {
      try {
        localStorage.setItem(LAST_METHOD_KEY, v.paymentMethod)
      } catch {
        /* bỏ qua: chế độ riêng tư */
      }
    }
    onSubmit(
      {
        type: v.type,
        amount: v.amount,
        categoryId: v.categoryId,
        paymentMethod: v.paymentMethod,
        note: v.note.trim() || null,
        occurredAt,
      },
      { added, removed },
    )
  })

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 pb-4">
      <div role="radiogroup" aria-label="Loại giao dịch" className="bg-muted grid grid-cols-2 gap-1 rounded-lg p-1">
        {(['expense', 'income'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={type === t}
            onClick={() => switchType(t)}
            className={cn(
              'rounded-md py-2 text-sm font-medium transition-colors',
              type === t
                ? t === 'expense'
                  ? 'bg-background text-expense shadow-sm'
                  : 'bg-background text-income shadow-sm'
                : 'text-muted-foreground',
            )}
          >
            {t === 'expense' ? vi.tx.expense : vi.tx.income}
          </button>
        ))}
      </div>

      <FormField label={vi.tx.amount} error={errors.amount?.message}>
        {(controlProps) => (
        <Controller
          control={form.control}
          name="amount"
          render={({ field }) => (
            <MoneyInput
              {...controlProps}
              ref={field.ref}
              value={field.value}
              onChange={(v) => field.onChange(v ?? undefined)}
              onBlur={field.onBlur}
              placeholder="0"
              autoFocus={!editing && !isTouchDevice()}
              className={cn('h-14 text-2xl font-semibold', type === 'income' ? 'text-income' : 'text-expense')}
            />
          )}
        />
        )}
      </FormField>

      <WalletPicker
        label={type === 'expense' ? vi.wallet.payFrom : vi.wallet.receiveInto}
        value={walletOf(method)}
        onChange={pickWallet}
      />

      <fieldset className="grid gap-2">
        <div className="flex items-center justify-between">
          <legend className="text-sm font-medium">{vi.tx.category}</legend>
          <Link to="/settings/categories" className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs">
            <Settings2 className="size-3.5" />
            {vi.categories.manage}
          </Link>
        </div>
        {categories.isPending ? (
          <div className="grid grid-cols-4 gap-2">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-[72px] rounded-lg" />
            ))}
          </div>
        ) : (
          <Controller
            control={form.control}
            name="categoryId"
            render={({ field }) => (
              <div className="grid grid-cols-4 gap-2">
                {options.map((c) => {
                  const selected = field.value === c.id
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => field.onChange(c.id)}
                      className={cn(
                        'flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-xs transition-colors',
                        selected ? 'border-primary bg-primary/10' : 'hover:bg-accent border-transparent',
                      )}
                    >
                      <CategoryIcon icon={c.icon} color={c.color} size="sm" />
                      <span className="line-clamp-1 w-full text-center">{c.name}</span>
                    </button>
                  )
                })}
              </div>
            )}
          />
        )}
        {errors.categoryId && (
          <p role="alert" className="text-destructive text-sm">
            {errors.categoryId.message}
          </p>
        )}
      </fieldset>

      <div className="grid grid-cols-[1fr_7.5rem] items-start gap-3">
        <FormField label={vi.tx.date} error={errors.date?.message}>
          <Input type="date" className="h-11" max={toDateInput(new Date())} {...form.register('date')} />
        </FormField>
        <FormField label={vi.tx.time} error={errors.time?.message}>
          <Input type="time" className="h-11" {...form.register('time')} />
        </FormField>
      </div>

      <FormField label={vi.tx.note} error={errors.note?.message}>
        <Textarea rows={2} placeholder={vi.tx.notePlaceholder} maxLength={500} {...form.register('note')} />
      </FormField>

      <AttachmentField
        existing={existing}
        loadingExisting={existingQuery.isLoading}
        added={added}
        onAdd={(imgs) => setAdded((a) => [...a, ...imgs])}
        onRemoveAdded={(key) =>
          setAdded((a) => {
            const img = a.find((x) => x.key === key)
            if (img) URL.revokeObjectURL(img.url)
            return a.filter((x) => x.key !== key)
          })
        }
        onRemoveExisting={(id) => setRemoved((r) => [...r, id])}
      />

      <div className="flex gap-2 pt-1">
        {onDelete && (
          <Button type="button" variant="outline" size="lg" className="h-11" onClick={onDelete} disabled={deleting} aria-label={vi.common.delete}>
            {deleting ? <Loader2 className="animate-spin" /> : <Trash2 className="text-destructive" />}
          </Button>
        )}
        <Button type="submit" size="lg" className="h-11 flex-1" disabled={submitting}>
          {submitting && <Loader2 className="animate-spin" />}
          {vi.common.save}
        </Button>
      </div>
    </form>
  )
}
