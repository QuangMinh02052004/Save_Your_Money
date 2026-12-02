import { HandCoins, Landmark, Wallet, type LucideIcon } from 'lucide-react'
import { vi } from '@/lib/i18n/vi'
import type { Wallet as WalletKey } from '@/lib/schemas/balance'

/** Biểu tượng + tên của 3 nguồn tiền (dùng chung cho thẻ ví, sheet chuyển tiền, form giao dịch). */
export const WALLET_META: Record<WalletKey, { icon: LucideIcon; label: string; long: string }> = {
  cash: { icon: Wallet, label: vi.wallet.cash, long: vi.wallet.cashLong },
  pocket: { icon: HandCoins, label: vi.wallet.pocket, long: vi.wallet.pocketLong },
  bank: { icon: Landmark, label: vi.wallet.bank, long: vi.wallet.bankLong },
}
