import { Paperclip } from 'lucide-react'
import { AmountText } from '@/components/common/AmountText'
import { CategoryIcon } from '@/features/categories/icons'
import { useCategoryMap } from '@/features/categories/api'
import { formatVND } from '@/lib/format'
import { vi } from '@/lib/i18n/vi'
import { dayLabel } from '@/lib/month'
import { PAYMENT_METHOD_LABELS, type Transaction } from '@/lib/schemas/transaction'
import { groupByDay } from './group'
import { useTransactionSheet } from './sheet-store'

export function TransactionRow({ tx }: { tx: Transaction }) {
  const categories = useCategoryMap()
  const openEdit = useTransactionSheet((s) => s.openEdit)
  const cat = categories.get(tx.categoryId)
  return (
    <button
      type="button"
      onClick={() => openEdit(tx)}
      className="hover:bg-accent/60 flex w-full items-center gap-3 px-4 py-3 text-left transition-colors"
    >
      <CategoryIcon icon={cat?.icon ?? 'circle-ellipsis'} color={cat?.color ?? '#64748b'} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{cat?.name ?? '—'}</p>
        <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
          {tx.attachmentCount > 0 && (
            <span className="inline-flex shrink-0 items-center gap-0.5" aria-label={`${tx.attachmentCount} ảnh`}>
              <Paperclip className="size-3.5" />
              {tx.attachmentCount > 1 && <span className="text-xs tabular-nums">{tx.attachmentCount}</span>}
            </span>
          )}
          <span className="truncate">{tx.note || PAYMENT_METHOD_LABELS[tx.paymentMethod]}</span>
        </p>
      </div>
      <AmountText amount={tx.amount} type={tx.type} />
    </button>
  )
}

/** closingByDay: tiền cuối ngày ('yyyy-MM-dd' → số tiền) — hiện "còn X" ở đầu mỗi ngày. */
export function GroupedTransactionList({
  items,
  closingByDay,
}: {
  items: Transaction[]
  closingByDay?: Map<string, number> | undefined
}) {
  return (
    <div className="space-y-4">
      {groupByDay(items).map((g) => {
        const net = g.income - g.expense
        const closing = closingByDay?.get(g.day)
        return (
          <section key={g.day} className="bg-card overflow-hidden rounded-xl border">
            <header className="bg-muted/50 flex items-center justify-between gap-2 px-4 py-2 text-sm">
              <h3 className="font-medium">{dayLabel(g.date)}</h3>
              <span className="flex min-w-0 flex-wrap items-baseline justify-end gap-x-2 tabular-nums">
                <span className={net >= 0 ? 'text-income' : 'text-muted-foreground'}>
                  {net >= 0 ? '+' : '−'}
                  {formatVND(Math.abs(net))}
                </span>
                {closing !== undefined && (
                  <span className="text-muted-foreground text-xs" title={vi.wallet.endOfDay}>
                    {vi.wallet.left(`${closing < 0 ? '−' : ''}${formatVND(Math.abs(closing))}`)}
                  </span>
                )}
              </span>
            </header>
            <ul className="divide-y">
              {g.items.map((tx) => (
                <li key={tx.id}>
                  <TransactionRow tx={tx} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
