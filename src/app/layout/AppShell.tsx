import { LogOut, Moon, Plus, Sun } from 'lucide-react'
import { Logo } from '@/components/common/Logo'
import { AddTransactionFab } from '@/features/transactions/AddTransactionFab'
import { useTransactionSheet } from '@/features/transactions/sheet-store'
import { TransactionSheet } from '@/features/transactions/TransactionSheet'
import { NavLink, Outlet } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/features/auth/store'
import { NativeBridge } from '@/features/notifications/NativeBridge'
import { WebPushBridge } from '@/features/notifications/WebPushBridge'
import { isNative } from '@/lib/platform'
import { useSettings, useUpdateSettings } from '@/features/settings/api'
import { vi } from '@/lib/i18n/vi'
import { resolveDark, useTheme } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { NAV_ITEMS } from './nav-items'

function ThemeToggle() {
  const preference = useTheme((s) => s.preference)
  const update = useUpdateSettings()
  const isDark = resolveDark(preference, window.matchMedia('(prefers-color-scheme: dark)').matches)
  const toggle = () => {
    const theme = isDark ? 'light' : 'dark'
    useTheme.getState().setPreference(theme)
    update.mutate({ theme }) // đồng bộ sang thiết bị khác
  }
  return (
    <Button variant="ghost" size="icon" aria-label={vi.theme.toggle} onClick={toggle}>
      {isDark ? <Sun /> : <Moon />}
    </Button>
  )
}

function AccountMenu() {
  const user = useAuth((s) => s.user)
  const logout = useAuth((s) => s.logout)
  const initial = (user?.name ?? '?').trim().charAt(0).toUpperCase()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={user?.name ?? 'Tài khoản'} className="rounded-full">
          <span className="bg-primary/15 text-primary flex size-8 items-center justify-center rounded-full text-sm font-semibold">
            {initial}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <p className="truncate font-medium">{user?.name}</p>
          <p className="text-muted-foreground truncate text-xs">{user?.email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void logout()}>
          <LogOut />
          {vi.auth.logout}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Sidebar ≥768px, bottom tab <768px. */
export function AppShell() {
  const openNew = useTransactionSheet((s) => s.openNew)
  useSettings() // áp theme + định dạng tiền từ server
  return (
    <div className="flex min-h-dvh">
      <aside className="bg-card sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r md:flex">
        <div className="flex items-center gap-2 px-5 py-5">
          <Logo className="size-8" />
          <span className="text-lg font-semibold">{vi.app.name}</span>
        </div>
        <div className="px-3 pb-3">
          <Button className="w-full" onClick={() => openNew()}>
            <Plus />
            {vi.tx.add}
          </Button>
        </div>
        <nav className="flex flex-1 flex-col gap-1 px-3">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                )
              }
            >
              <Icon className="size-5" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center justify-between p-3">
          <AccountMenu />
          <ThemeToggle />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="bg-background/85 pt-safe sticky top-0 z-30 border-b backdrop-blur md:hidden">
          <div className="flex h-14 items-center justify-between px-4">
            <div className="flex items-center gap-2">
              <Logo className="size-7" />
              <span className="font-semibold">{vi.app.name}</span>
            </div>
            <div className="flex items-center gap-1">
              <ThemeToggle />
              <AccountMenu />
            </div>
          </div>
        </header>

        <main className="pb-nav mx-auto w-full max-w-5xl flex-1 px-4 pt-4 md:px-8 md:pt-8 md:pb-8">
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="Điều hướng chính"
        className="bg-card/95 pb-safe fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur md:hidden"
      >
        <ul className="grid grid-cols-5">
          {NAV_ITEMS.filter((i) => !i.desktopOnly).map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium',
                    isActive ? 'text-primary' : 'text-muted-foreground',
                  )
                }
              >
                <Icon className="size-5" />
                <span className="truncate">{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <AddTransactionFab />
      <TransactionSheet />
      {isNative() ? <NativeBridge /> : <WebPushBridge />}
    </div>
  )
}
