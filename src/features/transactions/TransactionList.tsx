import { AmountText } from '@/components/common/AmountText'
import { CategoryIcon } from '@/features/categories/icons'
import { useCategoryMap } from '@/features/categories/api'
import { formatVND } from '@/lib/format'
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
        <p className="text-muted-foreground truncate text-sm">
          {tx.note || PAYMENT_METHOD_LABELS[tx.paymentMethod]}
        </p>
      </div>
      <AmountText amount={tx.amount} type={tx.type} />
    </button>
  )
}

export function GroupedTransactionList({ items }: { items: Transaction[] }) {
  return (
    <div className="space-y-4">
      {groupByDay(items).map((g) => {
        const net = g.income - g.expense
        return (
          <section key={g.day} className="bg-card overflow-hidden rounded-xl border">
            <header className="bg-muted/50 flex items-center justify-between px-4 py-2 text-sm">
              <h3 className="font-medium">{dayLabel(g.date)}</h3>
              <span className={net >= 0 ? 'text-income tabular-nums' : 'text-muted-foreground tabular-nums'}>
                {net >= 0 ? '+' : '−'}
                {formatVND(Math.abs(net))}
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
