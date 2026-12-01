import { ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MonthSwitcher } from '@/components/common/MonthSwitcher'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/features/auth/store'
import { BudgetAlertBanner } from '@/features/budgets/BudgetAlertBanner'
import { BudgetOverviewCard } from '@/features/budgets/BudgetOverviewCard'
import { ReminderBanner } from '@/features/notifications/ReminderBanner'
import { useRecentTransactions } from '@/features/transactions/api'
import { useTransactionSheet } from '@/features/transactions/sheet-store'
import { TransactionRow } from '@/features/transactions/TransactionList'
import { vi } from '@/lib/i18n/vi'
import { currentMonth } from '@/lib/month'
import { SummaryCard } from './SummaryCard'
import { WalletCard } from './WalletCard'

function RecentTransactions() {
  const { data, isPending, isError, error, refetch } = useRecentTransactions(5)
  const openNew = useTransactionSheet((s) => s.openNew)

  return (
    <Card className="gap-2">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>{vi.tx.recent}</CardTitle>
        <Button variant="ghost" size="sm" asChild>
          <Link to="/transactions">
            {vi.common.seeAll}
            <ChevronRight />
          </Link>
        </Button>
      </CardHeader>
      <CardContent className="px-0">
        {isPending ? (
          <div className="px-4">
            <ListSkeleton rows={4} />
          </div>
        ) : isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : data.length === 0 ? (
          <EmptyState
            title={vi.tx.emptyTitle}
            description={vi.tx.emptyDesc}
            action={
              <Button onClick={() => openNew()}>
                <Plus />
                {vi.tx.add}
              </Button>
            }
          />
        ) : (
          <ul className="divide-y">
            {data.map((tx) => (
              <li key={tx.id}>
                <TransactionRow tx={tx} />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

export function DashboardPage() {
  const name = useAuth((s) => s.user?.name)
  const [month, setMonth] = useState(currentMonth)

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold md:text-2xl">
          {name ? vi.dashboard.greeting(name.split(' ').at(-1) ?? name) : vi.nav.dashboard}
        </h1>
        <MonthSwitcher month={month} onChange={setMonth} />
      </div>
      <ReminderBanner />
      <WalletCard />
      <SummaryCard month={month} />
      <BudgetAlertBanner month={month} />
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <RecentTransactions />
        <div className="order-first lg:order-none">
          <BudgetOverviewCard month={month} />
        </div>
      </div>
    </section>
  )
}
