import type { ReactNode } from 'react'
import { Logo } from '@/components/common/Logo'
import { vi } from '@/lib/i18n/vi'

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string
  subtitle: string
  children: ReactNode
  footer: ReactNode
}) {
  return (
    <div className="pt-safe pb-safe flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <Logo className="size-16 drop-shadow-md" />
          <p className="text-muted-foreground text-sm font-medium">{vi.app.name}</p>
          <div>
            <h1 className="text-2xl font-semibold">{title}</h1>
            <p className="text-muted-foreground mt-1">{subtitle}</p>
          </div>
        </div>
        {children}
        <p className="text-muted-foreground mt-6 text-center text-sm">{footer}</p>
      </div>
    </div>
  )
}
