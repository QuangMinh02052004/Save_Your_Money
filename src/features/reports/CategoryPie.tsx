import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { EmptyState } from '@/components/common/states'
import { CategoryIcon } from '@/features/categories/icons'
import { useCategoryMap } from '@/features/categories/api'
import { formatPercent, formatVND } from '@/lib/format'
import { vi } from '@/lib/i18n/vi'
import type { CategoryTotal } from '@/lib/schemas/report'
import { foldCategories } from './fold'

const OTHER_COLOR = '#94a3b8'

type Slice = { key: string; name: string; value: number; count: number; color: string; icon: string }

function SliceTooltip({ active, payload, total }: { active?: boolean; payload?: { payload: Slice }[]; total: number }) {
  const s = payload?.[0]?.payload
  if (!active || !s) return null
  return (
    <div className="bg-popover text-popover-foreground rounded-lg border px-3 py-2 text-sm shadow-md">
      <p className="font-medium">{s.name}</p>
      <p className="tabular-nums">
        {formatVND(s.value)} · {formatPercent(s.value / total)}
      </p>
      <p className="text-muted-foreground text-xs">{s.count} giao dịch</p>
    </div>
  )
}

/**
 * Donut theo danh mục. Màu = màu của danh mục (theo thực thể, không theo thứ hạng).
 * Mã hoá phụ cho người mù màu: khe 2px giữa lát + danh sách tên/số tiền/% bên dưới (bảng xem).
 */
export function CategoryPie({ items }: { items: CategoryTotal[] }) {
  const categories = useCategoryMap()
  const total = items.reduce((s, x) => s + x.total, 0)

  if (items.length === 0 || total === 0) {
    return <EmptyState title={vi.reports.noData} className="py-10" />
  }

  const slices: Slice[] = foldCategories(items).map((x) => {
    const cat = x.categoryId ? categories.get(x.categoryId) : undefined
    return {
      key: x.categoryId ?? 'other',
      name: x.categoryId ? (cat?.name ?? '—') : vi.reports.otherCategories,
      value: x.total,
      count: x.count,
      color: x.categoryId ? (cat?.color ?? OTHER_COLOR) : OTHER_COLOR,
      icon: x.categoryId ? (cat?.icon ?? 'circle-ellipsis') : 'circle-ellipsis',
    }
  })

  return (
    <div className="grid items-center gap-4 md:grid-cols-[220px_1fr]">
      <div className="relative mx-auto aspect-square w-full max-w-[220px]">
        <ResponsiveContainer>
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="name"
              innerRadius="62%"
              outerRadius="100%"
              stroke="var(--card)"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {slices.map((s) => (
                <Cell key={s.key} fill={s.color} />
              ))}
            </Pie>
            <Tooltip content={<SliceTooltip total={total} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-muted-foreground text-xs">{vi.reports.total}</span>
          <span className="text-base font-semibold tabular-nums">{formatVND(total)}</span>
        </div>
      </div>

      <ul className="divide-y" aria-label={vi.reports.byCategory}>
        {slices.map((s) => (
          <li key={s.key} className="flex items-center gap-3 py-2.5">
            <CategoryIcon icon={s.icon} color={s.color} size="sm" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{s.name}</span>
            <span className="text-muted-foreground w-12 text-right text-xs tabular-nums">
              {formatPercent(s.value / total, 0)}
            </span>
            <span className="w-28 text-right text-sm font-semibold tabular-nums">{formatVND(s.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
