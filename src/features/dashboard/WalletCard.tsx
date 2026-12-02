import { ArrowLeftRight, Coins, Landmark, Loader2, Pencil, Wallet, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { MoneyInput } from '@/components/common/MoneyInput'
import { ResponsiveSheet } from '@/components/common/ResponsiveSheet'
import { ErrorState } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useBalance, useSetBalance, useWalletTransfer } from '@/features/reports/api'
import { formatVND } from '@/lib/format'
import { vi } from '@/lib/i18n/vi'
import { currentMonth, toDateInput } from '@/lib/month'
import { balanceOnDay, type BalanceReport, type TransferDirection } from '@/lib/schemas/balance'
import { cn } from '@/lib/utils'

const signed = (v: number) => `${v < 0 ? '−' : ''}${formatVND(Math.abs(v))}`
const errorText = (err: unknown) => (err instanceof Error ? err.message : vi.common.errorGeneric)

type Wallets = NonNullable<BalanceReport['wallets']>

/** Nhập tiền trong bóp + trong tài khoản (lần đầu, tách ví, hoặc chỉnh lại cho khớp thực tế). */
function BalanceSheet({
  open,
  onOpenChange,
  report,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  report: BalanceReport
}) {
  const isSetup = report.openingBalance === null
  const [cash, setCash] = useState<number | null>(report.wallets?.cash ?? null)
  const [bank, setBank] = useState<number | null>(report.wallets?.bank ?? null)
  const [error, setError] = useState<string>()
  const save = useSetBalance()
  const total = (cash ?? 0) + (bank ?? 0)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (cash === null && bank === null) return setError(vi.wallet.enterAmount)
    try {
      await save.mutateAsync({ cash: cash ?? 0, bank: bank ?? 0 })
      toast.success(vi.wallet.saved)
      onOpenChange(false)
    } catch (err) {
      toast.error(errorText(err))
    }
  }

  const description = isSetup
    ? vi.wallet.setupDesc
    : report.wallets
      ? vi.wallet.adjustDesc
      : vi.wallet.splitDesc(signed(report.current))

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={isSetup ? vi.wallet.setupTitle : report.wallets ? vi.wallet.adjust : vi.wallet.split}
      description={description}
    >
      <form onSubmit={(e) => void submit(e)} noValidate className="grid gap-4 pb-4">
        <FormField label={vi.wallet.cashLong} error={error}>
          {(controlProps) => (
            <MoneyInput
              {...controlProps}
              value={cash}
              onChange={(v) => {
                setCash(v)
                setError(undefined)
              }}
              placeholder="0"
              className="h-12 text-xl font-semibold"
            />
          )}
        </FormField>
        <FormField label={vi.wallet.bankLong}>
          {(controlProps) => (
            <MoneyInput
              {...controlProps}
              value={bank}
              onChange={(v) => {
                setBank(v)
                setError(undefined)
              }}
              placeholder="0"
              className="h-12 text-xl font-semibold"
            />
          )}
        </FormField>
        <p className="bg-muted/60 flex items-center justify-between rounded-lg px-3 py-2.5 text-sm">
          <span className="text-muted-foreground">{vi.wallet.total}</span>
          <span className="font-semibold tabular-nums">{formatVND(total)}</span>
        </p>
        <Button type="submit" size="lg" className="h-11" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" />}
          {vi.common.save}
        </Button>
      </form>
    </ResponsiveSheet>
  )
}

/** Rút tiền từ tài khoản ra bóp, hoặc nạp tiền trong bóp vào tài khoản. */
function TransferSheet({
  open,
  onOpenChange,
  wallets,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  wallets: Wallets
}) {
  const [direction, setDirection] = useState<TransferDirection>('withdraw')
  const [amount, setAmount] = useState<number | null>(null)
  const [error, setError] = useState<string>()
  const transfer = useWalletTransfer()
  const moved = amount ?? 0
  const after =
    direction === 'withdraw'
      ? { cash: wallets.cash + moved, bank: wallets.bank - moved }
      : { cash: wallets.cash - moved, bank: wallets.bank + moved }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!amount) return setError(vi.wallet.enterAmount)
    try {
      await transfer.mutateAsync({ direction, amount })
      toast.success(vi.wallet.transferred)
      onOpenChange(false)
    } catch (err) {
      setError(errorText(err))
    }
  }

  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title={vi.wallet.transferTitle} description={vi.wallet.transferDesc}>
      <form onSubmit={(e) => void submit(e)} noValidate className="grid gap-4 pb-4">
        <div role="radiogroup" aria-label={vi.wallet.transferTitle} className="bg-muted grid grid-cols-2 gap-1 rounded-lg p-1">
          {(['withdraw', 'deposit'] as const).map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={direction === d}
              onClick={() => {
                setDirection(d)
                setError(undefined)
              }}
              className={cn(
                'rounded-md py-2 text-sm font-medium transition-colors',
                direction === d ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground',
              )}
            >
              {d === 'withdraw' ? vi.wallet.withdraw : vi.wallet.deposit}
            </button>
          ))}
        </div>

        <FormField label={vi.tx.amount} error={error}>
          {(controlProps) => (
            <MoneyInput
              {...controlProps}
              value={amount}
              onChange={(v) => {
                setAmount(v)
                setError(undefined)
              }}
              placeholder="0"
              className="h-12 text-xl font-semibold"
            />
          )}
        </FormField>

        <div className="grid grid-cols-2 gap-2 text-sm">
          <AfterTile icon={Wallet} label={vi.wallet.cash} before={wallets.cash} after={after.cash} />
          <AfterTile icon={Landmark} label={vi.wallet.bank} before={wallets.bank} after={after.bank} />
        </div>

        <Button type="submit" size="lg" className="h-11" disabled={transfer.isPending}>
          {transfer.isPending ? <Loader2 className="animate-spin" /> : <ArrowLeftRight />}
          {direction === 'withdraw' ? vi.wallet.withdrawCta : vi.wallet.depositCta}
        </Button>
      </form>
    </ResponsiveSheet>
  )
}

function AfterTile({ icon: Icon, label, before, after }: { icon: LucideIcon; label: string; before: number; after: number }) {
  const changed = before !== after
  return (
    <div className="bg-muted/60 min-w-0 rounded-lg px-3 py-2">
      <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
        <Icon className="size-3.5" />
        {label}
      </p>
      <p className={cn('truncate font-semibold tabular-nums', after < 0 && 'text-destructive')}>{signed(after)}</p>
      {changed && <p className="text-muted-foreground truncate text-xs tabular-nums line-through">{signed(before)}</p>}
    </div>
  )
}

function WalletTile({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: number }) {
  return (
    <div className="bg-muted/60 min-w-0 rounded-lg px-3 py-2.5">
      <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
        <Icon className="size-3.5 shrink-0" />
        <span className="truncate">{label}</span>
      </p>
      <p className={cn('truncate text-base font-semibold tabular-nums', value < 0 && 'text-destructive')}>
        {signed(value)}
      </p>
    </div>
  )
}

type SheetKind = 'balance' | 'transfer' | null

/** Số tiền hiện có, tách tiền trong bóp / tài khoản; tiền dư hôm trước chuyển sang hôm nay. Luôn là tháng hiện tại. */
export function WalletCard() {
  const { data, isPending, isError, error, refetch } = useBalance(currentMonth())
  const [sheet, setSheet] = useState<SheetKind>(null)
  const close = (o: boolean) => !o && setSheet(null)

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
              <Coins className="size-5" />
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
            <div className="-mr-2 flex shrink-0 items-center">
              {data.wallets && (
                <Button variant="ghost" size="sm" className="text-primary h-9" onClick={() => setSheet('transfer')}>
                  <ArrowLeftRight />
                  {vi.wallet.transfer}
                </Button>
              )}
              <Button variant="ghost" size="icon" aria-label={vi.wallet.adjust} onClick={() => setSheet('balance')}>
                <Pencil />
              </Button>
            </div>
          )}
        </div>

        {!isPending && isSetup && (
          <div className="space-y-3">
            <p className="text-muted-foreground text-sm">{vi.wallet.setupDesc}</p>
            <Button className="w-full sm:w-auto" onClick={() => setSheet('balance')}>
              {vi.wallet.setupCta}
            </Button>
          </div>
        )}

        {!isPending && !isSetup && (
          <>
            {data.wallets ? (
              <div className="grid grid-cols-2 gap-2">
                <WalletTile icon={Wallet} label={vi.wallet.cash} value={data.wallets.cash} />
                <WalletTile icon={Landmark} label={vi.wallet.bank} value={data.wallets.bank} />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setSheet('balance')}
                className="border-primary/50 text-primary hover:bg-primary/5 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed px-3 py-2.5 text-sm font-medium"
              >
                <Wallet className="size-4" />
                {vi.wallet.split}
              </button>
            )}
            <TodayLine report={data} />
          </>
        )}
      </CardContent>

      {data && sheet === 'balance' && <BalanceSheet open onOpenChange={close} report={data} />}
      {data?.wallets && sheet === 'transfer' && <TransferSheet open onOpenChange={close} wallets={data.wallets} />}
    </Card>
  )
}

function TodayLine({ report }: { report: BalanceReport }) {
  const today = balanceOnDay(report, toDateInput(new Date()))
  const net = today.income - today.expense
  return (
    <div className="text-muted-foreground flex items-center justify-between gap-3 border-t pt-3 text-sm">
      <span className="min-w-0 truncate">
        {vi.wallet.carriedShort}: <span className="text-foreground font-medium tabular-nums">{signed(today.start)}</span>
      </span>
      <span className="shrink-0">
        {vi.wallet.today}:{' '}
        <span
          className={cn(
            'font-medium tabular-nums',
            net > 0 && 'text-income',
            net < 0 && 'text-expense',
            net === 0 && 'text-foreground',
          )}
        >
          {net > 0 ? '+' : net < 0 ? '−' : ''}
          {formatVND(Math.abs(net))}
        </span>
      </span>
    </div>
  )
}
