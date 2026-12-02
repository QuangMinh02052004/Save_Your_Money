import { ArrowDownRight, ArrowLeftRight, ArrowUpRight, Pencil, Wallet } from 'lucide-react'
import { useState } from 'react'
import { ErrorState } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useBalance, useMonthSummary } from '@/features/reports/api'
import { formatPercent, formatVND } from '@/lib/format'
import { vi } from '@/lib/i18n/vi'
import { currentMonth, monthLabel, toDateInput } from '@/lib/month'
import { balanceOnDay, walletPercents, WALLETS, type BalanceReport, type WalletAmounts } from '@/lib/schemas/balance'
import { cn } from '@/lib/utils'
import { WALLET_META } from '@/lib/wallet-meta'
import { BalanceSheet, signed, TransferSheet } from './WalletSheets'

/** % thay đổi so với tháng trước; null nếu tháng trước = 0 */
export function changeRatio(cur: number, prev: number): number | null {
  if (prev === 0) return null
  return (cur - prev) / prev
}

/** Chip % thay đổi — nền trắng mờ để đọc được trên nền primary ở cả 2 theme */
function Delta({ ratio, goodWhenUp }: { ratio: number | null; goodWhenUp: boolean }) {
  if (ratio === null) return null
  const up = ratio >= 0
  const good = up === goodWhenUp
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <span
      title={vi.dashboard.vsLastMonth}
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold',
        good ? 'bg-white/25' : 'bg-black/25',
      )}
    >
      <Icon className="size-3" />
      {formatPercent(Math.abs(ratio), 0)}
    </span>
  )
}

function Stat({
  label,
  value,
  delta,
  loading,
}: {
  label: string
  value: number
  delta: React.ReactNode
  loading: boolean
}) {
  return (
    <div className="min-w-0 rounded-xl bg-black/10 p-3 dark:bg-black/20">
      <div className="flex items-center justify-between gap-1">
        <p className="text-xs opacity-85">{label}</p>
        {!loading && delta}
      </div>
      {loading ? (
        <Skeleton className="mt-1.5 h-5 w-24 bg-white/25" />
      ) : (
        <p className="mt-1 truncate text-base font-semibold tabular-nums">{formatVND(value)}</p>
      )}
    </div>
  )
}

/** Độ đậm của từng nguồn trên nền primary — cùng dùng cho thanh tỉ lệ và chấm chú thích. */
const SHADE = { cash: 'bg-white', pocket: 'bg-white/60', bank: 'bg-white/30' } as const

/** Bóp / túi / tài khoản: thanh tỉ lệ + từng dòng số tiền và %. */
function WalletBreakdown({ wallets }: { wallets: WalletAmounts }) {
  const pct = walletPercents(wallets)
  const positive = WALLETS.some((w) => wallets[w] > 0)
  const share = (w: (typeof WALLETS)[number]) => pct[w] / 100
  return (
    <div className="space-y-2.5">
      {positive && (
        <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-black/15" aria-hidden>
          {WALLETS.filter((w) => share(w) > 0).map((w) => (
            <div key={w} className={cn('h-full first:rounded-l-full last:rounded-r-full', SHADE[w])} style={{ width: `${share(w) * 100}%` }} />
          ))}
        </div>
      )}
      <ul className="divide-y divide-white/15 rounded-xl bg-black/10 dark:bg-black/20">
        {WALLETS.map((w) => {
          const { icon: Icon, label } = WALLET_META[w]
          const value = wallets[w]
          return (
            <li key={w} className="flex items-center gap-2.5 px-3 py-2.5 text-sm">
              <span className={cn('size-2.5 shrink-0 rounded-full', SHADE[w])} aria-hidden />
              <Icon className="size-4 shrink-0 opacity-85" />
              <span className="min-w-0 flex-1 truncate">{label}</span>
              {value > 0 && <span className="shrink-0 text-xs tabular-nums opacity-80">{pct[w]}%</span>}
              <span className="w-[6.5rem] shrink-0 text-right font-semibold tabular-nums">{signed(value)}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function TodayLine({ report }: { report: BalanceReport }) {
  const today = balanceOnDay(report, toDateInput(new Date()))
  const net = today.income - today.expense
  return (
    <div className="flex items-center justify-between gap-3 text-xs">
      <span className="min-w-0 truncate opacity-85">
        {vi.wallet.carriedShort}: <span className="font-semibold tabular-nums">{signed(today.start)}</span>
      </span>
      <span className="shrink-0 opacity-85">
        {vi.wallet.today}:{' '}
        <span className="font-semibold tabular-nums">
          {net > 0 ? '+' : ''}
          {signed(net)}
        </span>
      </span>
    </div>
  )
}

const onPrimaryGhost = 'text-primary-foreground hover:bg-white/15 hover:text-primary-foreground'

type SheetKind = 'balance' | 'transfer' | null

/**
 * Thẻ chính trang tổng quan. Số dư = bóp + túi + tài khoản (tháng hiện tại: số tiền đang có;
 * tháng trước: số dư cuối tháng đó), kèm thu / chi của tháng.
 */
export function SummaryCard({ month }: { month: string }) {
  const summary = useMonthSummary(month)
  const balance = useBalance(month)
  const [sheet, setSheet] = useState<SheetKind>(null)
  const close = (o: boolean) => !o && setSheet(null)

  if (summary.isError || balance.isError) {
    return (
      <Card>
        <ErrorState
          error={summary.error ?? balance.error}
          onRetry={() => void Promise.all([summary.refetch(), balance.refetch()])}
        />
      </Card>
    )
  }

  const data = summary.data
  const report = balance.data
  const loading = summary.isPending || balance.isPending
  const isCurrent = month === currentMonth()
  const setup = report?.openingBalance === null
  const endOfMonth = report ? (report.days.at(-1)?.end ?? report.monthStart) : 0
  const headline = setup ? (data?.balance ?? 0) : isCurrent ? (report?.current ?? 0) : endOfMonth
  const label = setup
    ? vi.dashboard.monthNet
    : isCurrent
      ? vi.dashboard.balance
      : vi.dashboard.balanceEndOf(monthLabel(month))
  const wallets = isCurrent && !setup ? (report?.wallets ?? null) : null
  const rate = data?.savingRate ?? null

  return (
    <Card className="from-primary to-primary/80 text-primary-foreground overflow-hidden border-0 bg-gradient-to-br">
      <CardContent className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm opacity-85">{label}</p>
            {loading ? (
              <Skeleton className="mt-2 h-9 w-48 bg-white/25" />
            ) : (
              <p className="mt-1 truncate text-3xl font-bold tracking-tight tabular-nums">{signed(headline)}</p>
            )}
            {wallets && <p className="mt-0.5 text-xs opacity-80">{vi.dashboard.balanceSum}</p>}
          </div>
          {!loading && isCurrent && !setup && (
            <div className="-mr-2 flex shrink-0 items-center">
              {wallets && (
                <Button variant="ghost" size="sm" className={cn('h-9', onPrimaryGhost)} onClick={() => setSheet('transfer')}>
                  <ArrowLeftRight />
                  {vi.wallet.transfer}
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                className={onPrimaryGhost}
                aria-label={vi.wallet.adjust}
                onClick={() => setSheet('balance')}
              >
                <Pencil />
              </Button>
            </div>
          )}
        </div>

        {!loading && setup && (
          <div className="space-y-3 rounded-xl bg-black/10 p-3 dark:bg-black/20">
            <p className="text-sm opacity-90">{vi.wallet.setupDesc}</p>
            <Button variant="secondary" className="w-full" onClick={() => setSheet('balance')}>
              <Wallet />
              {vi.wallet.setupCta}
            </Button>
          </div>
        )}

        {!loading && !setup && isCurrent && !wallets && (
          <Button variant="secondary" className="w-full" onClick={() => setSheet('balance')}>
            <Wallet />
            {vi.wallet.split}
          </Button>
        )}

        {wallets && <WalletBreakdown wallets={wallets} />}
        {!loading && !setup && isCurrent && report && <TodayLine report={report} />}
        {!loading && !setup && !isCurrent && <p className="text-xs opacity-80">{vi.dashboard.pastBreakdown}</p>}

        <div className="grid grid-cols-2 gap-2">
          <Stat
            label={vi.dashboard.income}
            value={data?.income ?? 0}
            loading={loading}
            delta={data && <Delta ratio={changeRatio(data.income, data.previous.income)} goodWhenUp />}
          />
          <Stat
            label={vi.dashboard.expense}
            value={data?.expense ?? 0}
            loading={loading}
            delta={data && <Delta ratio={changeRatio(data.expense, data.previous.expense)} goodWhenUp={false} />}
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="opacity-85">{vi.dashboard.savingRate}</span>
            <span className="font-semibold tabular-nums">
              {loading ? '…' : rate === null ? vi.dashboard.noIncome : formatPercent(rate, 0)}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-black/15 dark:bg-black/25" aria-hidden>
            <div
              className="h-full rounded-full bg-white/85 transition-[width] duration-500"
              style={{ width: `${Math.max(0, Math.min(1, rate ?? 0)) * 100}%` }}
            />
          </div>
        </div>
      </CardContent>

      {report && sheet === 'balance' && <BalanceSheet open onOpenChange={close} report={report} />}
      {report?.wallets && sheet === 'transfer' && (
        <TransferSheet open onOpenChange={close} wallets={report.wallets} />
      )}
    </Card>
  )
}
