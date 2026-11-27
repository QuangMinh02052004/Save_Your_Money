import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, Loader2, XCircle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { api } from '@/lib/api-client'
import { vi } from '@/lib/i18n/vi'

type Health = { ok: boolean; db?: 'up'; latencyMs?: number }

function StatusRow({ label, state }: { label: string; state: 'loading' | 'up' | 'down' }) {
  return (
    <div className="flex items-center justify-between py-2">
      <span>{label}</span>
      {state === 'loading' && (
        <span className="text-muted-foreground flex items-center gap-2 text-sm">
          <Loader2 className="size-4 animate-spin" />
          {vi.health.checking}
        </span>
      )}
      {state === 'up' && (
        <span className="text-income flex items-center gap-2 text-sm font-medium">
          <CheckCircle2 className="size-4" />
          {vi.health.up}
        </span>
      )}
      {state === 'down' && (
        <span className="text-expense flex items-center gap-2 text-sm font-medium">
          <XCircle className="size-4" />
          {vi.health.down}
        </span>
      )}
    </div>
  )
}

/** P1: trang kiểm tra kết nối API + DB. P4 sẽ thay bằng dashboard thật. */
export function DashboardPage() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: () => api.get<Health>('/health', { query: { db: 1 } }),
    retry: false,
  })

  const apiState = health.isPending ? 'loading' : health.isError ? 'down' : 'up'
  const dbState = health.isPending ? 'loading' : health.data?.db === 'up' ? 'up' : 'down'

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{vi.nav.dashboard}</h1>
        <p className="text-muted-foreground">{vi.app.tagline}</p>
      </div>
      <Card className="max-w-md">
        <CardHeader>
          <CardTitle>{vi.health.title}</CardTitle>
        </CardHeader>
        <CardContent className="divide-y">
          <StatusRow label={vi.health.api} state={apiState} />
          <StatusRow label={vi.health.db} state={dbState} />
        </CardContent>
      </Card>
    </section>
  )
}
