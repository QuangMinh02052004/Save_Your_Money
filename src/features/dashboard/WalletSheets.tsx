/** Sheet nhập số tiền đang có (bóp / túi / tài khoản) và sheet chuyển tiền giữa các nguồn. */
import { ArrowRight, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { MoneyInput } from '@/components/common/MoneyInput'
import { ResponsiveSheet } from '@/components/common/ResponsiveSheet'
import { WalletPicker } from '@/components/common/WalletPicker'
import { Button } from '@/components/ui/button'
import { useSetBalance, useWalletTransfer } from '@/features/reports/api'
import { formatVND } from '@/lib/format'
import { vi } from '@/lib/i18n/vi'
import { WALLETS, type BalanceReport, type Wallet as WalletKey, type WalletAmounts } from '@/lib/schemas/balance'
import { cn } from '@/lib/utils'
import { WALLET_META } from '@/lib/wallet-meta'

export const signed = (v: number) => `${v < 0 ? '−' : ''}${formatVND(Math.abs(v))}`
const errorText = (err: unknown) => (err instanceof Error ? err.message : vi.common.errorGeneric)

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
export function BalanceSheet({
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

/** Chuyển tiền giữa bóp / túi / tài khoản (rút ATM, bỏ tiền ra túi…). */
export function TransferSheet({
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
