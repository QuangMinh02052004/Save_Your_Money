import { useState } from 'react'
import { MonthSwitcher } from '@/components/common/MonthSwitcher'
import { ErrorState } from '@/components/common/states'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { changeRatio } from '@/features/dashboard/SummaryCard'
import { formatPercent, formatVND } from '@/lib/format'
import { vi } from '@/lib/i18n/vi'
import { currentMonth, monthShortLabel, shiftMonth } from '@/lib/month'
import type { TxType } from '@/lib/schemas/common'
import type { Granularity, MonthSummary } from '@/lib/schemas/report'
import { cn } from '@/lib/utils'
import { useCategoryTotals, useMonthSummary, useTrend } from './api'
import { CategoryPie } from './CategoryPie'
import { TrendBars, TrendLegend } from './TrendBars'

function StatTile({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: 'income' | 'expense' }) {
  return (
    <Card className="gap-1 py-4">
      <CardContent className="space-y-1">
        <p className="text-muted-foreground text-xs">{label}</p>
        <p className={cn('truncate text-lg font-semibold tabular-nums', tone === 'income' && 'text-income')}>{value}</p>
        {hint && <p className="text-muted-foreground line-clamp-2 text-xs">{hint}</p>}
      </CardContent>
    </Card>
  )
}

function deltaText(cur: number, prev: number, month: string) {
  const r = changeRatio(cur, prev)
  if (r === null) return vi.reports.noPrev
  return `${r >= 0 ? '↑' : '↓'} ${formatPercent(Math.abs(r), 0)} so với ${monthShortLabel(shiftMonth(month, -1))}`
}

function MonthCompare({ s, month }: { s: MonthSummary; month: string }) {
  const rows = [
    { label: vi.tx.income, cur: s.income, prev: s.previous.income, goodUp: true },
    { label: vi.tx.expense, cur: s.expense, prev: s.previous.expense, goodUp: false },
    { label: vi.reports.balance, cur: s.balance, prev: s.previous.income - s.previous.expense, goodUp: true },
  ]
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-muted-foreground text-xs">
          <th className="py-2 text-left font-normal" />
          <th className="py-2 text-right font-normal">
            {monthShortLabel(month)} <span className="opacity-70">/ {monthShortLabel(shiftMonth(month, -1))}</span>
          </th>
          <th className="py-2 text-right font-normal">±</th>
        </tr>
      </thead>
      <tbody className="divide-y">
        {rows.map((r) => {
          const diff = r.cur - r.prev
          const good = diff === 0 ? null : diff > 0 === r.goodUp
          return (
            <tr key={r.label}>
              <td className="py-2.5 font-medium">{r.label}</td>
              <td className="py-2.5 text-right tabular-nums">
                <p className="font-medium whitespace-nowrap">{formatVND(r.cur)}</p>
                <p className="text-muted-foreground text-xs whitespace-nowrap">{formatVND(r.prev)}</p>
              </td>
              <td
                className={cn(
                  'py-2.5 pl-3 text-right text-xs font-semibold whitespace-nowrap tabular-nums',
                  good === true && 'text-income',
                  good === false && 'text-expense',
                )}
              >
                {diff > 0 ? '+' : diff < 0 ? '−' : ''}
                {formatVND(Math.abs(diff))}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

export function ReportsPage() {
  const [month, setMonth] = useState(currentMonth)
  const [pieType, setPieType] = useState<TxType>('expense')
  const [granularity, setGranularity] = useState<Granularity>('day')

  const summary = useMonthSummary(month)
  const byCategory = useCategoryTotals(month, pieType)
  const trend = useTrend(month, granularity)
  const s = summary.data

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">{vi.nav.reports}</h1>
        <MonthSwitcher month={month} onChange={setMonth} />
      </div>

      {summary.isError ? (
        <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {!s ? (
            Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[92px] rounded-xl" />)
          ) : (
            <>
              <StatTile label={vi.tx.income} value={formatVND(s.income)} hint={deltaText(s.income, s.previous.income, month)} tone="income" />
              <StatTile label={vi.tx.expense} value={formatVND(s.expense)} hint={deltaText(s.expense, s.previous.expense, month)} />
              <StatTile label={vi.reports.balance} value={`${s.balance < 0 ? '−' : ''}${formatVND(Math.abs(s.balance))}`} hint={vi.dashboard.txCount(s.transactionCount)} />
              <StatTile
                label={vi.dashboard.savingRate}
                value={s.savingRate === null ? '—' : formatPercent(s.savingRate, 0)}
                hint={s.savingRate === null ? vi.dashboard.noIncome : undefined}
              />
            </>
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>{vi.reports.byCategory}</CardTitle>
            <Tabs value={pieType} onValueChange={(v) => setPieType(v as TxType)}>
              <TabsList>
                <TabsTrigger value="expense">{vi.tx.expense}</TabsTrigger>
                <TabsTrigger value="income">{vi.tx.income}</TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>
          <CardContent>
            {byCategory.isPending ? (
              <Skeleton className="mx-auto aspect-square w-48 rounded-full" />
            ) : byCategory.isError ? (
              <ErrorState error={byCategory.error} onRetry={() => void byCategory.refetch()} />
            ) : (
              <CategoryPie items={byCategory.data} />
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <div className="space-y-1.5">
              <CardTitle>{vi.reports.trend}</CardTitle>
              <TrendLegend />
            </div>
            <Tabs value={granularity} onValueChange={(v) => setGranularity(v as Granularity)}>
              <TabsList>
                <TabsTrigger value="day">{vi.reports.day}</TabsTrigger>
                <TabsTrigger value="week">{vi.reports.week}</TabsTrigger>
                <TabsTrigger value="month">{vi.reports.month}</TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>
          <CardContent>
            {trend.isPending ? (
              <Skeleton className="h-64 w-full" />
            ) : trend.isError ? (
              <ErrorState error={trend.error} onRetry={() => void trend.refetch()} />
            ) : (
              <TrendBars data={trend.data} granularity={granularity} />
            )}
          </CardContent>
        </Card>
      </div>

      {s && (
        <Card>
          <CardHeader>
            <CardTitle>{vi.reports.compare}</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <MonthCompare s={s} month={month} />
          </CardContent>
        </Card>
      )}
    </section>
  )
}
