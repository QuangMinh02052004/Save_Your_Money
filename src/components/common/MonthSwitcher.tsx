import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { vi } from '@/lib/i18n/vi'
import { currentMonth, monthLabel, shiftMonth } from '@/lib/month'

export function MonthSwitcher({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const isCurrent = month >= currentMonth()
  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="icon" aria-label={vi.common.prevMonth} onClick={() => onChange(shiftMonth(month, -1))}>
        <ChevronLeft />
      </Button>
      <span className="min-w-32 text-center text-sm font-medium tabular-nums">{monthLabel(month)}</span>
      <Button
        variant="ghost"
        size="icon"
        aria-label={vi.common.nextMonth}
        disabled={isCurrent}
        onClick={() => onChange(shiftMonth(month, 1))}
      >
        <ChevronRight />
      </Button>
    </div>
  )
}
