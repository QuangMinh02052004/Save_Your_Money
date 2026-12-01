import { Loader2, Plus, Search } from 'lucide-react'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { MonthSwitcher } from '@/components/common/MonthSwitcher'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useCategories } from '@/features/categories/api'
import { useBalance } from '@/features/reports/api'
import { vi } from '@/lib/i18n/vi'
import { currentMonth } from '@/lib/month'
import type { TxType } from '@/lib/schemas/common'
import { useTransactions } from './api'
import { useTransactionSheet } from './sheet-store'
import { GroupedTransactionList } from './TransactionList'

const ALL = '__all__'

export function TransactionsPage() {
  const [month, setMonth] = useState(currentMonth)
  const [type, setType] = useState<TxType | typeof ALL>(ALL)
  const [categoryId, setCategoryId] = useState<string>(ALL)
  const [search, setSearch] = useState('')
  const q = useDeferredValue(search.trim())
  const openNew = useTransactionSheet((s) => s.openNew)
  const categories = useCategories()

  const filters = {
    month,
    type: type === ALL ? undefined : type,
    categoryId: categoryId === ALL ? undefined : categoryId,
    q: q || undefined,
    limit: 30,
  }
  const query = useTransactions(filters)
  const items = query.data?.pages.flatMap((p) => p.items) ?? []
  const hasFilters = type !== ALL || categoryId !== ALL || Boolean(q)
  const balance = useBalance(month)
  const closingByDay = useMemo(
    () =>
      balance.data && balance.data.openingBalance !== null
        ? new Map(balance.data.days.map((d) => [d.day, d.end]))
        : undefined,
    [balance.data],
  )

  // Tự tải thêm khi cuộn tới cuối
  const sentinel = useRef<HTMLDivElement>(null)
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query
  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasNextPage) return
    const io = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && !isFetchingNextPage) void fetchNextPage()
    })
    io.observe(el)
    return () => io.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  const categoryOptions = (categories.data ?? []).filter((c) => type === ALL || c.type === type)

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">{vi.nav.transactions}</h1>
        <MonthSwitcher month={month} onChange={setMonth} />
      </div>

      <div className="grid gap-2 md:grid-cols-[auto_1fr_220px]">
        <Tabs
          value={type}
          onValueChange={(v) => {
            setType(v as TxType | typeof ALL)
            setCategoryId(ALL)
          }}
        >
          <TabsList className="grid w-full grid-cols-3 md:w-auto">
            <TabsTrigger value={ALL}>{vi.common.all}</TabsTrigger>
            <TabsTrigger value="expense">{vi.tx.expense}</TabsTrigger>
            <TabsTrigger value="income">{vi.tx.income}</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative">
          <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={vi.tx.searchPlaceholder}
            aria-label={vi.common.search}
            className="pl-9"
          />
        </div>
        <Select value={categoryId} onValueChange={setCategoryId}>
          <SelectTrigger className="w-full" aria-label={vi.tx.category}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{vi.tx.allCategories}</SelectItem>
            {categoryOptions.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {query.isPending ? (
        <ListSkeleton rows={8} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          title={hasFilters ? vi.tx.emptyFiltered : vi.tx.emptyTitle}
          description={hasFilters ? undefined : vi.tx.emptyDesc}
          action={
            !hasFilters && (
              <Button onClick={() => openNew()}>
                <Plus />
                {vi.tx.add}
              </Button>
            )
          }
        />
      ) : (
        <>
          <GroupedTransactionList items={items} closingByDay={closingByDay} />
          <div ref={sentinel} />
          {hasNextPage && (
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => void fetchNextPage()} disabled={isFetchingNextPage}>
                {isFetchingNextPage && <Loader2 className="animate-spin" />}
                {vi.common.loadMore}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
