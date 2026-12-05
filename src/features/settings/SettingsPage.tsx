import {
  Bell,
  BellRing,
  ChevronRight,
  Download,
  Loader2,
  LogOut,
  Monitor,
  Moon,
  Shapes,
  Sun,
  Trash2,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { ErrorState } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { useAuth } from '@/features/auth/store'
import { useWebPushState, WebPushSettings } from '@/features/notifications/WebPushSettings'
import { api } from '@/lib/api-client'
import { formatVND } from '@/lib/format'
import { vi } from '@/lib/i18n/vi'
import { isNative } from '@/lib/platform'
import { pushEnabled } from '@/lib/push'
import { CURRENCY_DISPLAYS, type Settings } from '@/lib/schemas/settings'
import { cn } from '@/lib/utils'
import { useExportCsv, useSettings, useUpdateSettings, useWipeData } from './api'

const WIPE_PHRASE = 'XOÁ DỮ LIỆU'

const TIMEZONES = ['Asia/Ho_Chi_Minh', 'Asia/Bangkok', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Los_Angeles', 'UTC']

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-muted-foreground px-1 text-xs font-semibold tracking-wide uppercase">{title}</h2>
      <Card className="gap-0 divide-y py-0">{children}</Card>
    </section>
  )
}

function Row({
  icon: Icon,
  label,
  desc,
  children,
  danger,
}: {
  icon: LucideIcon
  label: string
  desc?: string
  children?: ReactNode
  danger?: boolean
}) {
  return (
    <div className="flex min-h-14 items-center gap-3 px-4 py-3">
      <Icon className={cn('size-5 shrink-0', danger ? 'text-destructive' : 'text-muted-foreground')} />
      <div className="min-w-0 flex-1">
        <p className={cn('text-sm font-medium', danger && 'text-destructive')}>{label}</p>
        {desc && <p className="text-muted-foreground text-xs">{desc}</p>}
      </div>
      {children}
    </div>
  )
}

function LinkRow({ to, icon, label }: { to: string; icon: LucideIcon; label: string }) {
  return (
    <Link to={to} className="hover:bg-accent/50 block">
      <Row icon={icon} label={label}>
        <ChevronRight className="text-muted-foreground size-4" />
      </Row>
    </Link>
  )
}

function ThemePicker({ value, onChange }: { value: Settings['theme']; onChange: (t: Settings['theme']) => void }) {
  const options = [
    { v: 'light', label: vi.theme.light, icon: Sun },
    { v: 'dark', label: vi.theme.dark, icon: Moon },
    { v: 'system', label: vi.theme.system, icon: Monitor },
  ] as const
  return (
    <div role="radiogroup" aria-label={vi.settings.theme} className="grid grid-cols-3 gap-2 px-4 py-3">
      {options.map(({ v, label, icon: Icon }) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={cn(
            'flex flex-col items-center gap-1.5 rounded-lg border py-3 text-xs font-medium transition-colors',
            value === v ? 'border-primary bg-primary/10 text-primary' : 'hover:bg-accent',
          )}
        >
          <Icon className="size-5" />
          {label}
        </button>
      ))}
    </div>
  )
}

export function SettingsPage() {
  const user = useAuth((s) => s.user)
  const logout = useAuth((s) => s.logout)
  const settings = useSettings()
  const update = useUpdateSettings()
  const exportCsv = useExportCsv()
  const wipe = useWipeData()
  const [wipeOpen, setWipeOpen] = useState(false)
  const [phrase, setPhrase] = useState('')
  const [webPush, setWebPush] = useWebPushState()
  const s = settings.data

  const patch = (p: Parameters<typeof update.mutate>[0]) =>
    update.mutate(p, { onError: (err) => toast.error(err.message) })

  const doExport = async () => {
    try {
      await exportCsv.mutateAsync()
      if (!isNative()) toast.success(vi.settings.exported)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : vi.common.errorGeneric)
    }
  }

  const doWipe = async () => {
    try {
      await wipe.mutateAsync(phrase)
      toast.success(vi.settings.wiped)
      setWipeOpen(false)
      setPhrase('')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : vi.common.errorGeneric)
    }
  }

  const [testing, setTesting] = useState(false)
  const pushTest = async () => {
    setTesting(true)
    try {
      await api.post('/settings/push-test')
      toast.success(vi.push.testSent)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : vi.common.errorGeneric)
    } finally {
      setTesting(false)
    }
  }

  const tzOptions = s && !TIMEZONES.includes(s.timezone) ? [s.timezone, ...TIMEZONES] : TIMEZONES

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold">{vi.nav.settings}</h1>

      <Section title={vi.settings.account}>
        <div className="flex items-center gap-3 px-4 py-4">
          <span className="bg-primary/15 text-primary flex size-11 items-center justify-center rounded-full text-lg font-semibold">
            {(user?.name ?? '?').charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{user?.name}</p>
            <p className="text-muted-foreground truncate text-sm">{user?.email}</p>
          </div>
        </div>
        <button type="button" onClick={() => void logout()} className="hover:bg-accent/50 block w-full text-left">
          <Row icon={LogOut} label={vi.auth.logout} />
        </button>
      </Section>

      {settings.isError ? (
        <ErrorState error={settings.error} onRetry={() => void settings.refetch()} />
      ) : !s ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : (
        <>
          <Section title={vi.settings.appearance}>
            <ThemePicker value={s.theme} onChange={(theme) => patch({ theme })} />
            <Row icon={Wallet} label={vi.settings.currency}>
              <Select value={s.currencyDisplay} onValueChange={(v) => patch({ currencyDisplay: v as Settings['currencyDisplay'] })}>
                <SelectTrigger className="w-40" aria-label={vi.settings.currency}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                  {CURRENCY_DISPLAYS.map((d) => (
                    <SelectItem key={d} value={d}>
                      {formatVND(1_000_000, d)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Row>
          </Section>

          <Section title={vi.settings.notifications}>
            {!isNative() && <WebPushSettings state={webPush} setState={setWebPush} />}
            <Row
              icon={Bell}
              label={vi.settings.dailyReminder}
              desc={isNative() ? undefined : webPush === 'on' ? vi.settings.reminderPushNote : vi.settings.reminderWebNote}
            >
              <Switch
                checked={s.notifyTime !== null}
                aria-label={vi.settings.dailyReminder}
                onCheckedChange={(on) => patch({ notifyTime: on ? '21:00' : null })}
              />
            </Row>
            {s.notifyTime !== null && (
              <Row icon={Bell} label={vi.settings.reminderTime}>
                <Input
                  type="time"
                  className="w-28"
                  aria-label={vi.settings.reminderTime}
                  defaultValue={s.notifyTime}
                  onBlur={(e) => e.target.value && e.target.value !== s.notifyTime && patch({ notifyTime: e.target.value })}
                />
              </Row>
            )}
            {isNative() && (
              <Row
                icon={BellRing}
                label={vi.push.budgetAlerts}
                desc={!pushEnabled() ? vi.push.notConfigured : s.hasPushToken ? vi.push.on : vi.push.off}
              >
                {pushEnabled() && s.hasPushToken && (
                  <Button size="sm" variant="outline" onClick={() => void pushTest()} disabled={testing}>
                    {testing && <Loader2 className="animate-spin" />}
                    {vi.push.test}
                  </Button>
                )}
              </Row>
            )}
            <Row icon={Monitor} label={vi.settings.timezone}>
              <Select value={s.timezone} onValueChange={(timezone) => patch({ timezone })}>
                <SelectTrigger className="w-44" aria-label={vi.settings.timezone}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                  {tzOptions.map((tz) => (
                    <SelectItem key={tz} value={tz}>
                      {tz.replace('_', ' ')}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Row>
          </Section>
        </>
      )}

      <Section title={vi.settings.data}>
        <LinkRow to="/settings/categories" icon={Shapes} label={vi.settings.manageCategories} />
        <LinkRow to="/budgets" icon={Wallet} label={vi.settings.manageBudgets} />
        <button type="button" onClick={() => void doExport()} disabled={exportCsv.isPending} className="hover:bg-accent/50 block w-full text-left">
          <Row icon={Download} label={vi.settings.exportCsv} desc={vi.settings.exportCsvDesc}>
            {exportCsv.isPending && <Loader2 className="size-4 animate-spin" />}
          </Row>
        </button>
        <button type="button" onClick={() => setWipeOpen(true)} className="hover:bg-destructive/5 block w-full text-left">
          <Row icon={Trash2} label={vi.settings.wipe} desc={vi.settings.wipeDesc} danger />
        </button>
      </Section>

      <p className="text-muted-foreground text-center text-xs">
        {vi.app.name} · {vi.settings.version} {import.meta.env.VITE_APP_VERSION ?? '0.1.0'}
      </p>

      <ConfirmDialog
        open={wipeOpen}
        onOpenChange={(o) => {
          setWipeOpen(o)
          if (!o) setPhrase('')
        }}
        title={vi.settings.wipeConfirmTitle}
        description={vi.settings.wipeConfirmDesc(WIPE_PHRASE)}
        confirmLabel={vi.common.delete}
        confirmDisabled={phrase !== WIPE_PHRASE || wipe.isPending}
        onConfirm={() => void doWipe()}
      >
        <Input
          value={phrase}
          onChange={(e) => setPhrase(e.target.value)}
          placeholder={WIPE_PHRASE}
          aria-label={vi.common.confirm}
          autoComplete="off"
        />
      </ConfirmDialog>
    </section>
  )
}
