import { Loader2, Pencil, Wallet } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { MoneyInput } from '@/components/common/MoneyInput'
import { ResponsiveSheet } from '@/components/common/ResponsiveSheet'
import { ErrorState } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useBalance, useSetBalance } from '@/features/reports/api'
import { formatVND } from '@/lib/format'
import { vi } from '@/lib/i18n/vi'
import { currentMonth, toDateInput } from '@/lib/month'
import { balanceOnDay } from '@/lib/schemas/balance'
import { cn } from '@/lib/utils'

const signed = (v: number) => `${v < 0 ? '−' : ''}${formatVND(Math.abs(v))}`

function BalanceSheet({
  open,
  onOpenChange,
  initial,
  isSetup,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  initial: number | null
  isSetup: boolean
}) {
  const [value, setValue] = useState<number | null>(initial)
  const [error, setError] = useState<string>()
  const save = useSetBalance()

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (value === null) return setError('Vui lòng nhập số tiền')
    try {
      await save.mutateAsync(value)
      toast.success(vi.wallet.saved)
      onOpenChange(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : vi.common.errorGeneric)
    }
  }

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={isSetup ? vi.wallet.setupTitle : vi.wallet.adjust}
      description={isSetup ? vi.wallet.setupDesc : vi.wallet.adjustDesc}
    >
      <form onSubmit={(e) => void submit(e)} noValidate className="grid gap-4 pb-4">
        <FormField label={vi.wallet.current} error={error}>
          {(controlProps) => (
            <MoneyInput
              {...controlProps}
              value={value}
              onChange={(v) => {
                setValue(v)
                setError(undefined)
              }}
              placeholder="0"
              autoFocus
              className="h-14 text-2xl font-semibold"
            />
          )}
        </FormField>
        <Button type="submit" size="lg" className="h-11" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" />}
          {vi.common.save}
        </Button>
      </form>
    </ResponsiveSheet>
  )
}

/** Số tiền hiện có; tiền dư hôm trước chuyển sang hôm nay. Luôn là tháng hiện tại, không theo bộ chọn tháng. */
export function WalletCard() {
  const { data, isPending, isError, error, refetch } = useBalance(currentMonth())
  const [open, setOpen] = useState(false)

  if (isError) {
    return (
      <Card>
        <ErrorState error={error} onRetry={() => void refetch()} />
      </Card>
    )
  }

  const isSetup = data?.openingBalance === null

  return (
    <Card className="gap-0 py-4">
      <CardContent className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <span className="bg-primary/10 text-primary grid size-10 shrink-0 place-items-center rounded-full">
              <Wallet className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-muted-foreground text-sm">{vi.wallet.title}</p>
              {isPending ? (
                <Skeleton className="mt-1 h-7 w-40" />
              ) : isSetup ? (
                <p className="text-muted-foreground mt-0.5 text-sm">{vi.wallet.setupTitle}</p>
              ) : (
                <p
                  className={cn(
                    'truncate text-2xl font-bold tracking-tight tabular-nums',
                    data.current < 0 && 'text-destructive',
                  )}
                >
                  {signed(data.current)}
                </p>
              )}
            </div>
          </div>
          {!isPending && !isSetup && (
            <Button variant="ghost" size="icon" aria-label={vi.wallet.adjust} onClick={() => setOpen(true)}>
              <Pencil />
            </Button>
          )}
        </div>

        {!isPending && isSetup && (
          <div className="space-y-3">
            <p className="text-muted-foreground text-sm">{vi.wallet.setupDesc}</p>
            <Button className="w-full sm:w-auto" onClick={() => setOpen(true)}>
              {vi.wallet.setupCta}
            </Button>
          </div>
        )}

        {!isPending && !isSetup && <TodayLine report={data} />}
      </CardContent>
      {open && (
        <BalanceSheet
          open={open}
          onOpenChange={setOpen}
          initial={isSetup ? null : (data?.current ?? null)}
          isSetup={isSetup}
        />
      )}
    </Card>
  )
}

function TodayLine({ report }: { report: Parameters<typeof balanceOnDay>[0] }) {
  const today = balanceOnDay(report, toDateInput(new Date()))
  const net = today.income - today.expense
  return (
    <div className="grid grid-cols-2 gap-2 text-sm">
      <div className="bg-muted/60 min-w-0 rounded-lg px-3 py-2">
        <p className="text-muted-foreground truncate text-xs">
          {vi.wallet.carriedShort}
        </p>
        <p className="truncate font-semibold tabular-nums">{signed(today.start)}</p>
      </div>
      <div className="bg-muted/60 min-w-0 rounded-lg px-3 py-2">
        <p className="text-muted-foreground truncate text-xs">{vi.wallet.todayNet}</p>
        <p
          className={cn(
            'truncate font-semibold tabular-nums',
            net > 0 && 'text-income',
            net < 0 && 'text-expense',
          )}
        >
          {net > 0 ? '+' : net < 0 ? '−' : ''}
          {formatVND(Math.abs(net))}
        </p>
      </div>
    </div>
  )
}
