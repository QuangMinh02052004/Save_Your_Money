import { Paperclip } from 'lucide-react'
import { AmountText } from '@/components/common/AmountText'
import { CategoryIcon } from '@/features/categories/icons'
import { useCategoryMap } from '@/features/categories/api'
import { formatVND } from '@/lib/format'
import { vi } from '@/lib/i18n/vi'
import { dayDetail, dayLabel, timeLabel, weekLabel, whenLabel } from '@/lib/month'
import { PAYMENT_METHOD_LABELS, type Transaction } from '@/lib/schemas/transaction'
import { groupByWeek, type DayGroup, type WeekGroup } from './group'
import { useTransactionSheet } from './sheet-store'

/**
 * when='time': chỉ hiện giờ (danh sách đã nhóm theo ngày);
 * when='datetime': hiện cả ngày + giờ (danh sách gần đây không nhóm).
 */
export function TransactionRow({ tx, when = 'time' }: { tx: Transaction; when?: 'time' | 'datetime' }) {
  const categories = useCategoryMap()
  const openEdit = useTransactionSheet((s) => s.openEdit)
  const cat = categories.get(tx.categoryId)
  const at = new Date(tx.occurredAt)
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
          <time dateTime={tx.occurredAt} className="shrink-0 tabular-nums">
            {when === 'time' ? timeLabel(at) : whenLabel(at)}
          </time>
          <span aria-hidden>·</span>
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

const money = (v: number) => `${v < 0 ? '−' : ''}${formatVND(Math.abs(v))}`

function WeekHeader({ week }: { week: WeekGroup }) {
  const { title, range } = weekLabel(week.start)
  return (
    <header className="flex items-baseline justify-between gap-3 px-1">
      <h2 className="min-w-0 truncate font-semibold">
        {title} <span className="text-muted-foreground text-sm font-normal tabular-nums">{range}</span>
      </h2>
      <p className="text-muted-foreground shrink-0 text-xs tabular-nums">
        {week.expense > 0 && (
          <>
            {vi.tx.spent} <span className="text-foreground font-semibold">{formatVND(week.expense)}</span>
          </>
        )}
        {week.expense > 0 && week.income > 0 && ' · '}
        {week.income > 0 && (
          <>
            {vi.tx.earned} <span className="text-income font-semibold">{formatVND(week.income)}</span>
          </>
        )}
      </p>
    </header>
  )
}

function DayCard({ group, closing }: { group: DayGroup; closing: number | undefined }) {
  const net = group.income - group.expense
  return (
    <section className="bg-card overflow-hidden rounded-xl border">
      <header className="bg-muted/50 flex items-center justify-between gap-3 px-4 py-2">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{dayLabel(group.date)}</h3>
          <p className="text-muted-foreground truncate text-xs tabular-nums">{dayDetail(group.date)}</p>
        </div>
        <div className="shrink-0 text-right tabular-nums">
          <p className={net >= 0 ? 'text-income text-sm font-medium' : 'text-sm font-medium'}>
            {net > 0 ? '+' : ''}
            {money(net)}
          </p>
          {closing !== undefined && (
            <p className="text-muted-foreground text-xs" title={vi.wallet.endOfDay}>
              {vi.wallet.left(money(closing))}
            </p>
          )}
        </div>
      </header>
      <ul className="divide-y">
        {group.items.map((tx) => (
          <li key={tx.id}>
            <TransactionRow tx={tx} />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Theo tuần → theo ngày → từng giao dịch (có giờ). closingByDay: tiền cuối ngày ('yyyy-MM-dd' → số tiền). */
export function GroupedTransactionList({
  items,
  closingByDay,
}: {
  items: Transaction[]
  closingByDay?: Map<string, number> | undefined
}) {
  return (
    <div className="space-y-6">
      {groupByWeek(items).map((w) => (
        <section key={w.key} className="space-y-2.5">
          <WeekHeader week={w} />
          {w.days.map((g) => (
            <DayCard key={g.day} group={g} closing={closingByDay?.get(g.day)} />
          ))}
        </section>
      ))}
    </div>
  )
}
