import { Loader2, RotateCcw } from 'lucide-react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { insetQuad, type Point, type Quad } from '@/lib/image/geometry'
import type { ScanSession } from '@/lib/image/process'

type Props = {
  session: ScanSession
  busy: boolean
  onCancel: () => void
  /** quad = null → dùng nguyên ảnh */
  onDone: (quad: Quad | null, enhance: boolean) => void
}

/**
 * Màn cắt sát ảnh hoá đơn (web): 4 góc đã đoán sẵn theo mép giấy, kéo để chỉnh; "Xong" sẽ nắn phẳng phối cảnh.
 * Dùng Radix Dialog lồng trong sheet giao dịch để không làm đóng sheet và không bị bẫy focus.
 */
export function CropScreen({ session, busy, onCancel, onDone }: Props) {
  const [quad, setQuad] = useState<Quad>(session.quad)
  const [enhance, setEnhance] = useState(true)
  const svgRef = useRef<SVGSVGElement>(null)
  const dragging = useRef<number | null>(null)
  const { width: W, height: H } = session
  const r = Math.max(W, H) * 0.022

  const toSvg = (e: React.PointerEvent): Point | null => {
    const svg = svgRef.current
    const ctm = svg?.getScreenCTM()
    if (!svg || !ctm) return null
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse())
    return { x: Math.min(Math.max(p.x, 0), W), y: Math.min(Math.max(p.y, 0), H) }
  }

  const onMove = (e: React.PointerEvent) => {
    e.stopPropagation()
    const i = dragging.current
    if (i === null) return
    const p = toSvg(e)
    if (!p) return
    setQuad((q) => q.map((pt, k) => (k === i ? p : pt)) as Quad)
  }

  const points = quad.map((p) => `${p.x},${p.y}`).join(' ')

  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && !busy && onCancel()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          data-vaul-no-drag
          // không cho sự kiện kéo lan lên Drawer (vaul) của sheet giao dịch
          onPointerDown={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          className="pt-safe pb-safe fixed inset-0 z-[70] flex flex-col bg-black text-white outline-none"
        >
          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <div className="min-w-0">
              <DialogPrimitive.Title className="font-semibold">Cắt sát hoá đơn</DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-xs text-white/70">
                {session.detected ? 'Đã tự nhận mép giấy — kéo 4 góc nếu cần chỉnh' : 'Kéo 4 góc khớp với mép giấy'}
              </DialogPrimitive.Description>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="text-white hover:bg-white/10 hover:text-white"
              onClick={() => setQuad(session.detected ? session.quad : insetQuad(W, H))}
              disabled={busy}
            >
              <RotateCcw />
              Đặt lại
            </Button>
          </div>

          <div className="relative min-h-0 flex-1 px-3">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${W} ${H}`}
              preserveAspectRatio="xMidYMid meet"
              className="size-full touch-none select-none"
              onPointerMove={onMove}
              onPointerUp={() => (dragging.current = null)}
              onPointerCancel={() => (dragging.current = null)}
            >
              <image href={session.preview} width={W} height={H} />
              {/* làm tối phần bị cắt bỏ */}
              <path
                d={`M0,0 H${W} V${H} H0 Z M${quad.map((p) => `${p.x},${p.y}`).join(' L')} Z`}
                fill="rgba(0,0,0,0.55)"
                fillRule="evenodd"
              />
              <polygon points={points} fill="none" stroke="#2dd4bf" strokeWidth={r * 0.25} strokeLinejoin="round" />
              {quad.map((p, i) => (
                <g key={i}>
                  <circle cx={p.x} cy={p.y} r={r} fill="rgba(45,212,191,0.35)" stroke="#fff" strokeWidth={r * 0.18} />
                  {/* vùng chạm rộng hơn cho ngón tay */}
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={r * 2.6}
                    fill="transparent"
                    className="cursor-grab"
                    role="slider"
                    aria-label={`Góc ${i + 1}`}
                    aria-valuenow={Math.round(p.x)}
                    onPointerDown={(e) => {
                      e.stopPropagation()
                      ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
                      dragging.current = i
                    }}
                  />
                </g>
              ))}
            </svg>
          </div>

          <div className="space-y-3 px-4 py-3">
            <div className="flex items-center justify-between">
              <Label htmlFor="crop-enhance" className="text-white">
                Làm rõ chữ (trắng đen)
              </Label>
              <Switch id="crop-enhance" checked={enhance} onCheckedChange={setEnhance} disabled={busy} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Button
                variant="ghost"
                className="text-white hover:bg-white/10 hover:text-white"
                onClick={onCancel}
                disabled={busy}
              >
                Huỷ
              </Button>
              <Button variant="secondary" onClick={() => onDone(null, enhance)} disabled={busy}>
                Ảnh gốc
              </Button>
              <Button onClick={() => onDone(quad, enhance)} disabled={busy}>
                {busy && <Loader2 className="animate-spin" />}
                Xong
              </Button>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
