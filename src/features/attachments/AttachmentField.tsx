import { ImagePlus, Loader2, ScanLine, X } from 'lucide-react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Skeleton } from '@/components/ui/skeleton'
import { compressImage, finishScan, startScan, type LocalImage, type ScanSession } from '@/lib/image/process'
import type { Quad } from '@/lib/image/geometry'
import { hasNativeScanner, scanWithNativeScanner } from '@/lib/scanner'
import { MAX_ATTACHMENTS_PER_TX, type AttachmentMeta } from '@/lib/schemas/attachment'
import { cn } from '@/lib/utils'
import { useAttachmentUrl } from './api'
import { CropScreen } from './CropScreen'

type Props = {
  existing: AttachmentMeta[]
  loadingExisting: boolean
  added: LocalImage[]
  onAdd: (imgs: LocalImage[]) => void
  onRemoveAdded: (key: string) => void
  onRemoveExisting: (id: string) => void
}

type Viewing = { src: string; label: string } | null

const errorMessage = (err: unknown) => (err instanceof Error ? err.message : 'Không xử lý được ảnh')

function Thumb({
  src,
  label,
  onOpen,
  onRemove,
}: {
  src: string | undefined
  label: string
  onOpen: () => void
  onRemove: () => void
}) {
  return (
    <div className="relative size-[72px] shrink-0">
      <button
        type="button"
        onClick={onOpen}
        disabled={!src}
        className="bg-muted size-full overflow-hidden rounded-lg border"
        aria-label={`Xem ${label}`}
      >
        {src ? (
          <img src={src} alt={label} className="size-full object-cover object-top" draggable={false} />
        ) : (
          <Skeleton className="size-full" />
        )}
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Bỏ ${label}`}
        className="bg-foreground text-background absolute -top-1.5 -right-1.5 grid size-6 place-items-center rounded-full shadow"
      >
        <X className="size-3.5" />
      </button>
    </div>
  )
}

function ExistingThumb({ meta, index, onOpen, onRemove }: { meta: AttachmentMeta; index: number; onOpen: (src: string) => void; onRemove: () => void }) {
  const { data: src } = useAttachmentUrl(meta.id)
  return <Thumb src={src} label={`ảnh ${index + 1}`} onOpen={() => src && onOpen(src)} onRemove={onRemove} />
}

/** Ảnh hoá đơn/chứng từ trong form giao dịch: quét (cắt sát) hoặc chọn từ thư viện. */
export function AttachmentField({ existing, loadingExisting, added, onAdd, onRemoveAdded, onRemoveExisting }: Props) {
  const cameraInput = useRef<HTMLInputElement>(null)
  const libraryInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [session, setSession] = useState<ScanSession | null>(null)
  const [finishing, setFinishing] = useState(false)
  const [viewing, setViewing] = useState<Viewing>(null)

  const count = existing.length + added.length
  const remaining = MAX_ATTACHMENTS_PER_TX - count
  const full = remaining <= 0

  const scan = async () => {
    if (!hasNativeScanner()) return cameraInput.current?.click()
    setBusy(true)
    try {
      const imgs = await scanWithNativeScanner(remaining)
      if (imgs) onAdd(imgs)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const onCameraFile = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      setSession(await startScan(file))
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const onLibraryFiles = async (files: FileList | null) => {
    const list = Array.from(files ?? []).slice(0, remaining)
    if (list.length === 0) return
    setBusy(true)
    try {
      onAdd(await Promise.all(list.map(compressImage)))
      if ((files?.length ?? 0) > list.length) toast.info(`Mỗi giao dịch tối đa ${MAX_ATTACHMENTS_PER_TX} ảnh`)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const finish = async (quad: Quad | null, enhance: boolean) => {
    if (!session) return
    setFinishing(true)
    // nhường 1 frame để spinner hiện trước khi xử lý điểm ảnh (chạy đồng bộ)
    await new Promise((r) => setTimeout(r, 30))
    try {
      onAdd([await finishScan(session, quad, enhance)])
      setSession(null)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setFinishing(false)
    }
  }

  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 flex w-full items-center justify-between text-sm font-medium">
        <span>Ảnh hoá đơn / chứng từ</span>
        <span className="text-muted-foreground text-xs font-normal tabular-nums">
          {count}/{MAX_ATTACHMENTS_PER_TX}
        </span>
      </legend>

      <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pt-1.5 pb-1">
        {existing.map((m, i) => (
          <ExistingThumb
            key={m.id}
            meta={m}
            index={i}
            onOpen={(src) => setViewing({ src, label: `Ảnh ${i + 1}` })}
            onRemove={() => onRemoveExisting(m.id)}
          />
        ))}
        {loadingExisting && <Skeleton className="size-[72px] shrink-0 rounded-lg" />}
        {added.map((img, i) => (
          <Thumb
            key={img.key}
            src={img.url}
            label={`ảnh mới ${i + 1}`}
            onOpen={() => setViewing({ src: img.url, label: `Ảnh mới ${i + 1}` })}
            onRemove={() => onRemoveAdded(img.key)}
          />
        ))}

        {!full && (
          <>
            <button
              type="button"
              onClick={() => void scan()}
              disabled={busy}
              className={cn(
                'border-primary/50 text-primary hover:bg-primary/5 flex size-[72px] shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-[11px] font-medium',
              )}
            >
              {busy ? <Loader2 className="size-5 animate-spin" /> : <ScanLine className="size-5" />}
              Quét / chụp
            </button>
            <button
              type="button"
              onClick={() => libraryInput.current?.click()}
              disabled={busy}
              className="text-muted-foreground hover:bg-accent flex size-[72px] shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-[11px] font-medium"
            >
              <ImagePlus className="size-5" />
              Thư viện
            </button>
          </>
        )}
      </div>

      <input
        ref={cameraInput}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          void onCameraFile(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <input
        ref={libraryInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          void onLibraryFiles(e.target.files)
          e.target.value = ''
        }}
      />

      {session && (
        <CropScreen
          session={session}
          busy={finishing}
          onCancel={() => setSession(null)}
          onDone={(q, enh) => void finish(q, enh)}
        />
      )}

      <DialogPrimitive.Root open={viewing !== null} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-black/95" />
          <DialogPrimitive.Content
            data-vaul-no-drag
            onPointerDown={(e) => e.stopPropagation()}
            className="pt-safe pb-safe fixed inset-0 z-[71] flex flex-col outline-none"
          >
            <div className="flex items-center justify-between px-4 py-3 text-white">
              <DialogPrimitive.Title className="text-sm font-medium">{viewing?.label}</DialogPrimitive.Title>
              <DialogPrimitive.Description className="sr-only">Xem ảnh chứng từ</DialogPrimitive.Description>
              <DialogPrimitive.Close className="grid size-9 place-items-center rounded-full hover:bg-white/10" aria-label="Đóng">
                <X className="size-5" />
              </DialogPrimitive.Close>
            </div>
            <div className="min-h-0 flex-1 p-3">
              {viewing && <img src={viewing.src} alt={viewing.label} className="size-full object-contain" />}
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </fieldset>
  )
}
