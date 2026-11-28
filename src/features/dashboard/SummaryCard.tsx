import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { ErrorState } from '@/components/common/states'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useMonthSummary } from '@/features/reports/api'
import { formatPercent, formatVND } from '@/lib/format'
import { vi } from '@/lib/i18n/vi'
import { cn } from '@/lib/utils'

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

export function SummaryCard({ month }: { month: string }) {
  const { data, isPending, isError, error, refetch } = useMonthSummary(month)

  if (isError) {
    return (
      <Card>
        <ErrorState error={error} onRetry={() => void refetch()} />
      </Card>
    )
  }

  const rate = data?.savingRate ?? null

  return (
    <Card className="from-primary to-primary/80 text-primary-foreground overflow-hidden border-0 bg-gradient-to-br">
      <CardContent className="space-y-4">
        <div>
          <p className="text-sm opacity-85">{vi.dashboard.balance}</p>
          {isPending ? (
            <Skeleton className="mt-2 h-9 w-48 bg-white/25" />
          ) : (
            <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">
              {data.balance < 0 && '−'}
              {formatVND(Math.abs(data.balance))}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Stat
            label={vi.dashboard.income}
            value={data?.income ?? 0}
            loading={isPending}
            delta={data && <Delta ratio={changeRatio(data.income, data.previous.income)} goodWhenUp />}
          />
          <Stat
            label={vi.dashboard.expense}
            value={data?.expense ?? 0}
            loading={isPending}
            delta={
              data && <Delta ratio={changeRatio(data.expense, data.previous.expense)} goodWhenUp={false} />
            }
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="opacity-85">{vi.dashboard.savingRate}</span>
            <span className="font-semibold tabular-nums">
              {isPending ? '…' : rate === null ? vi.dashboard.noIncome : formatPercent(rate, 0)}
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
    </Card>
  )
}
