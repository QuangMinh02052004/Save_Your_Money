import { BellRing, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useSettings } from '@/features/settings/api'
import { useRecentTransactions } from '@/features/transactions/api'
import { useTransactionSheet } from '@/features/transactions/sheet-store'
import { vi } from '@/lib/i18n/vi'
import { toDateInput } from '@/lib/month'
import { isNative } from '@/lib/platform'
import { shouldShowReminderBanner } from '@/lib/reminder'

const KEY = 'stk.reminder.dismissed'

const readDismissed = () => {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

/** Web không có push → nhắc bằng banner khi mở app sau giờ nhắc mà hôm nay chưa ghi gì. */
export function ReminderBanner() {
  const { data: settings } = useSettings()
  const { data: recent } = useRecentTransactions(5)
  const openNew = useTransactionSheet((s) => s.openNew)
  const [dismissedOn, setDismissedOn] = useState(readDismissed)

  if (isNative() || !settings || !recent) return null
  const today = toDateInput(new Date())
  const show = shouldShowReminderBanner({
    notifyTime: settings.notifyTime,
    hasTransactionToday: recent.some((t) => toDateInput(new Date(t.occurredAt)) === today),
    dismissedOn,
  })
  if (!show) return null

  const dismiss = () => {
    try {
      localStorage.setItem(KEY, today)
    } catch {
      // bỏ qua
    }
    setDismissedOn(today)
  }

  return (
    <div role="status" className="border-primary/30 bg-primary/5 flex items-start gap-3 rounded-xl border p-4">
      <BellRing className="text-primary mt-0.5 size-5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{vi.reminder.bannerTitle}</p>
        <p className="text-muted-foreground text-sm">{vi.reminder.bannerBody}</p>
        <div className="mt-3 flex gap-2">
          <Button size="sm" onClick={() => openNew()}>
            {vi.reminder.addNow}
          </Button>
          <Button size="sm" variant="ghost" onClick={dismiss}>
            {vi.reminder.later}
          </Button>
        </div>
      </div>
      <Button variant="ghost" size="icon-sm" aria-label={vi.common.close} onClick={dismiss}>
        <X />
      </Button>
    </div>
  )
}
