import { useQueryClient } from '@tanstack/react-query'
import { BellRing, Loader2, Share } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { api } from '@/lib/api-client'
import { vi } from '@/lib/i18n/vi'
import { disableWebPush, enableWebPush, getWebPushState, isIos, type WebPushState } from '@/lib/web-push'
import { useWebPushInfo, webPushKey } from './api'

/** Trạng thái Web Push của máy này; tự cập nhật khi quay lại app (vd. vừa đổi quyền trong Cài đặt iPhone). */
export function useWebPushState() {
  const [state, setState] = useState<WebPushState | null>(null)
  const refresh = useCallback(() => {
    void getWebPushState().then(setState)
  }, [])
  useEffect(() => {
    refresh()
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])
  return [state, setState] as const
}

/** Dòng "Thông báo trên điện thoại này" trong Cài đặt (bản web / iPhone). */
export function WebPushSettings({ state, setState }: { state: WebPushState | null; setState: (s: WebPushState) => void }) {
  const qc = useQueryClient()
  const info = useWebPushInfo()
  const [busy, setBusy] = useState(false)
  const [testing, setTesting] = useState(false)
  const publicKey = info.data?.publicKey ?? null

  // Không await gì trước enableWebPush: iOS chỉ cho xin quyền ngay trong lần chạm
  const toggle = (on: boolean) => {
    if (busy) return
    setBusy(true)
    const run = on && publicKey ? enableWebPush(publicKey) : disableWebPush().then(() => 'off' as const)
    void run
      .then((next) => {
        setState(next)
        if (on) {
          if (next === 'on') toast.success(vi.webPush.enabled)
          else toast.error(vi.webPush.blocked)
        } else toast.success(vi.webPush.disabled)
      })
      .catch((err: unknown) => toast.error(err instanceof Error ? err.message : vi.common.errorGeneric))
      .finally(() => {
        setBusy(false)
        void qc.invalidateQueries({ queryKey: webPushKey })
      })
  }

  const test = async () => {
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

  if (state === null) return null

  const canToggle = (state === 'on' || state === 'off') && (publicKey !== null || state === 'on')
  const desc =
    state === 'on'
      ? vi.webPush.on
      : state === 'off'
        ? info.isSuccess && !publicKey
          ? vi.webPush.notConfigured
          : vi.webPush.off
        : state === 'denied'
          ? isIos()
            ? vi.webPush.deniedIos
            : vi.webPush.denied
          : state === 'unsupported'
            ? vi.webPush.unsupported
            : null

  return (
    <div className="px-4 py-3">
      <div className="flex min-h-8 items-center gap-3">
        <BellRing className={state === 'on' ? 'text-primary size-5 shrink-0' : 'text-muted-foreground size-5 shrink-0'} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{vi.webPush.title}</p>
          {desc && <p className="text-muted-foreground text-xs">{desc}</p>}
        </div>
        {busy ? (
          <Loader2 className="text-muted-foreground size-5 animate-spin" />
        ) : (
          canToggle && <Switch checked={state === 'on'} aria-label={vi.webPush.title} onCheckedChange={toggle} />
        )}
      </div>

      {state === 'needs-install' && (
        <div className="bg-muted/60 mt-3 rounded-lg p-3 text-sm">
          <p className="mb-1.5 font-medium">{vi.webPush.installTitle}</p>
          <ol className="text-muted-foreground list-decimal space-y-1 pl-5">
            {vi.webPush.installSteps.map((step, i) => (
              <li key={step}>
                {step}
                {i === 0 && <Share className="ml-1 inline size-3.5 align-[-2px]" />}
              </li>
            ))}
          </ol>
        </div>
      )}

      {state === 'on' && (
        <div className="mt-3 flex items-center justify-between gap-3 pl-8">
          <p className="text-muted-foreground text-xs">
            {info.data && info.data.devices > 1 ? vi.webPush.otherDevices(info.data.devices) : null}
          </p>
          <Button size="sm" variant="outline" onClick={() => void test()} disabled={testing}>
            {testing && <Loader2 className="animate-spin" />}
            {vi.push.test}
          </Button>
        </div>
      )}
    </div>
  )
}
