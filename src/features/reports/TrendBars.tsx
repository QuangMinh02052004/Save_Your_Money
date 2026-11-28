import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatCompactVND, formatVND } from '@/lib/format'
import { vi } from '@/lib/i18n/vi'
import { monthShortLabel } from '@/lib/month'
import type { Granularity, TrendPoint } from '@/lib/schemas/report'

const INCOME = 'var(--color-chart-income)'
const EXPENSE = 'var(--color-chart-expense)'

export function periodLabel(period: string, g: Granularity, long = false): string {
  if (g === 'month') return long ? `Tháng ${Number(period.slice(5, 7))}/${period.slice(0, 4)}` : monthShortLabel(period)
  const [, m, d] = period.split('-')
  if (g === 'week') return long ? `Tuần từ ${d}/${m}` : `${d}/${m}`
  return long ? `${d}/${m}` : String(Number(d))
}

function TrendTooltip({
  active,
  payload,
  granularity,
}: {
  active?: boolean
  payload?: { payload: TrendPoint }[]
  granularity: Granularity
}) {
  const p = payload?.[0]?.payload
  if (!active || !p) return null
  return (
    <div className="bg-popover text-popover-foreground min-w-44 rounded-lg border px-3 py-2 text-sm shadow-md">
      <p className="mb-1 font-medium">{periodLabel(p.period, granularity, true)}</p>
      {(
        [
          [vi.tx.income, p.income, INCOME],
          [vi.tx.expense, p.expense, EXPENSE],
        ] as const
      ).map(([label, value, color]) => (
        <p key={label} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: color }} />
            {label}
          </span>
          <span className="tabular-nums">{formatVND(value)}</span>
        </p>
      ))}
    </div>
  )
}

export function TrendLegend() {
  return (
    <div className="flex items-center gap-4 text-xs" aria-hidden>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm" style={{ background: INCOME }} />
        {vi.tx.income}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm" style={{ background: EXPENSE }} />
        {vi.tx.expense}
      </span>
    </div>
  )
}

/** Cột thu/chi theo kỳ. Một trục y duy nhất (cùng đơn vị VND). */
export function TrendBars({ data, granularity }: { data: TrendPoint[]; granularity: Granularity }) {
  const dense = data.length > 14
  return (
    <div className="h-64 w-full" role="img" aria-label={vi.reports.trend}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barGap={2} barCategoryGap={dense ? '20%' : '16%'}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="period"
            tickFormatter={(v: string) => periodLabel(v, granularity)}
            tickLine={false}
            axisLine={false}
            interval={dense ? 'preserveStartEnd' : 0}
            minTickGap={8}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
          />
          <YAxis
            tickFormatter={(v: number) => formatCompactVND(v)}
            tickLine={false}
            axisLine={false}
            width={60}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
          />
          <Tooltip
            content={<TrendTooltip granularity={granularity} />}
            cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
          />
          <Bar dataKey="income" name={vi.tx.income} fill={INCOME} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
          <Bar dataKey="expense" name={vi.tx.expense} fill={EXPENSE} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
