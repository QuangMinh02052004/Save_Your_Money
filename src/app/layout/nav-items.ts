import { ChartPie, Home, ListOrdered, Settings, Target, Wallet, type LucideIcon } from 'lucide-react'
import { vi } from '@/lib/i18n/vi'

/** desktopOnly: chỉ hiện ở sidebar (bottom tab mobile giữ 5 mục) */
export type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean; desktopOnly?: boolean }

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: vi.nav.dashboard, icon: Home, end: true },
  { to: '/transactions', label: vi.nav.transactions, icon: ListOrdered },
  { to: '/budgets', label: vi.nav.budgets, icon: Wallet, desktopOnly: true },
  { to: '/reports', label: vi.nav.reports, icon: ChartPie },
  { to: '/goals', label: vi.nav.goals, icon: Target },
  { to: '/settings', label: vi.nav.settings, icon: Settings },
]
