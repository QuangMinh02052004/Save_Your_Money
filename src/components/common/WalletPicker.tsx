import { WALLETS, type Wallet } from '@/lib/schemas/balance'
import { cn } from '@/lib/utils'
import { WALLET_META } from '@/lib/wallet-meta'

/** Chọn 1 trong 3 nguồn tiền: trong bóp / trong túi / tài khoản. */
export function WalletPicker({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string
  value: Wallet
  disabled?: Wallet | undefined
  onChange: (w: Wallet) => void
}) {
  return (
    <div className="grid gap-1.5">
      <p className="text-sm font-medium">{label}</p>
      <div role="radiogroup" aria-label={label} className="bg-muted grid grid-cols-3 gap-1 rounded-lg p-1">
        {(WALLETS as readonly Wallet[]).map((w) => {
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
                'flex items-center justify-center gap-1.5 rounded-md py-2.5 text-sm font-medium transition-colors disabled:opacity-40',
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
