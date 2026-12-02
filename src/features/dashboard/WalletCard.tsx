import { ArrowLeftRight, ArrowRight, Coins, HandCoins, Landmark, Loader2, Pencil, Wallet, type LucideIcon } from 'lucide-react'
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
import { balanceOnDay, WALLETS, type BalanceReport, type Wallet as WalletKey, type WalletAmounts } from '@/lib/schemas/balance'
import { cn } from '@/lib/utils'

const signed = (v: number) => `${v < 0 ? '−' : ''}${formatVND(Math.abs(v))}`
const errorText = (err: unknown) => (err instanceof Error ? err.message : vi.common.errorGeneric)

const WALLET_META: Record<WalletKey, { icon: LucideIcon; label: string; long: string }> = {
  cash: { icon: Wallet, label: vi.wallet.cash, long: vi.wallet.cashLong },
  pocket: { icon: HandCoins, label: vi.wallet.pocket, long: vi.wallet.pocketLong },
  bank: { icon: Landmark, label: vi.wallet.bank, long: vi.wallet.bankLong },
}

/** Danh sách bóp / túi / tài khoản; `before` (nếu có) hiện số cũ gạch ngang cạnh số mới. */
function WalletList({ amounts, before }: { amounts: WalletAmounts; before?: WalletAmounts }) {
  return (
    <ul className="bg-muted/60 divide-border/70 divide-y rounded-lg">
      {WALLETS.map((w) => {
        const { icon: Icon, label } = WALLET_META[w]
        const value = amounts[w]
        const old = before?.[w]
        return (
          <li key={w} className="flex items-center gap-2.5 px-3 py-2.5 text-sm">
            <Icon className="text-muted-foreground size-4 shrink-0" />
            <span className="text-muted-foreground min-w-0 flex-1 truncate">{label}</span>
            {old !== undefined && old !== value && (
              <span className="text-muted-foreground shrink-0 text-xs tabular-nums line-through">{signed(old)}</span>
            )}
            <span className={cn('shrink-0 font-semibold tabular-nums', value < 0 && 'text-destructive')}>{signed(value)}</span>
          </li>
        )
      })}
    </ul>
  )
}

/** Nhập tiền trong bóp, túi, tài khoản (lần đầu, tách nguồn, hoặc chỉnh lại cho khớp thực tế). */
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
  const [values, setValues] = useState<Record<WalletKey, number | null>>({
    cash: report.wallets?.cash ?? null,
    pocket: report.wallets?.pocket ?? null,
    bank: report.wallets?.bank ?? null,
  })
  const [error, setError] = useState<string>()
  const save = useSetBalance()
  const total = WALLETS.reduce((s, w) => s + (values[w] ?? 0), 0)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (WALLETS.every((w) => values[w] === null)) return setError(vi.wallet.enterAmount)
    try {
      await save.mutateAsync({ cash: values.cash ?? 0, pocket: values.pocket ?? 0, bank: values.bank ?? 0 })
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
        {WALLETS.map((w, i) => (
          <FormField key={w} label={WALLET_META[w].long} error={i === 0 ? error : undefined}>
            {(controlProps) => (
              <MoneyInput
                {...controlProps}
                value={values[w]}
                onChange={(v) => {
                  setValues((prev) => ({ ...prev, [w]: v }))
                  setError(undefined)
                }}
                placeholder="0"
                className="h-12 text-xl font-semibold"
              />
            )}
          </FormField>
        ))}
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

/** Chọn 1 nguồn tiền (3 nút). */
function WalletPicker({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string
  value: WalletKey
  disabled?: WalletKey
  onChange: (w: WalletKey) => void
}) {
  return (
    <div className="grid gap-1.5">
      <p className="text-sm font-medium">{label}</p>
      <div role="radiogroup" aria-label={label} className="bg-muted grid grid-cols-3 gap-1 rounded-lg p-1">
        {WALLETS.map((w) => {
          const { icon: Icon, label: name } = WALLET_META[w]
          return (
            <button
              key={w}
              type="button"
              role="radio"
              aria-checked={value === w}
              disabled={disabled === w}
              onClick={() => onChange(w)}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-md py-2 text-sm font-medium transition-colors disabled:opacity-40',
                value === w ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground',
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span className="truncate">{name}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Chuyển tiền giữa bóp / túi / tài khoản (rút ATM, bỏ tiền ra túi…). */
function TransferSheet({
  open,
  onOpenChange,
  wallets,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  wallets: WalletAmounts
}) {
  const [from, setFrom] = useState<WalletKey>('bank')
  const [to, setTo] = useState<WalletKey>('cash')
  const [amount, setAmount] = useState<number | null>(null)
  const [error, setError] = useState<string>()
  const transfer = useWalletTransfer()
  const moved = amount ?? 0
  const after: WalletAmounts = { ...wallets, [from]: wallets[from] - moved }
  after[to] += moved

  const pickFrom = (w: WalletKey) => {
    setFrom(w)
    // nguồn và đích không được trùng: đổi đích sang nguồn còn lại
    if (w === to) setTo(WALLETS.find((x) => x !== w && x !== from) ?? from)
    setError(undefined)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!amount) return setError(vi.wallet.enterAmount)
    try {
      await transfer.mutateAsync({ from, to, amount })
      toast.success(vi.wallet.transferred)
      onOpenChange(false)
    } catch (err) {
      setError(errorText(err))
    }
  }

  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title={vi.wallet.transferTitle} description={vi.wallet.transferDesc}>
      <form onSubmit={(e) => void submit(e)} noValidate className="grid gap-4 pb-4">
        <WalletPicker label={vi.wallet.from} value={from} onChange={pickFrom} />
        <WalletPicker
          label={vi.wallet.to}
          value={to}
          disabled={from}
          onChange={(w) => {
            setTo(w)
            setError(undefined)
          }}
        />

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

        <WalletList amounts={after} before={wallets} />

        <Button type="submit" size="lg" className="h-11" disabled={transfer.isPending}>
          {transfer.isPending ? <Loader2 className="animate-spin" /> : <ArrowRight />}
          {vi.wallet.transferCta}
        </Button>
      </form>
    </ResponsiveSheet>
  )
}

type SheetKind = 'balance' | 'transfer' | null

/** Số tiền hiện có, tách bóp / túi / tài khoản; tiền dư hôm trước chuyển sang hôm nay. Luôn là tháng hiện tại. */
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
              <WalletList amounts={data.wallets} />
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
    <div className="text-muted-foreground flex items-center justify-between gap-3 pt-1 text-sm">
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
