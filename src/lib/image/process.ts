import { detectDocumentQuad, enhanceDocument, insetQuad, outputSize, warpPerspective, type Quad } from './geometry'

/** Ảnh đã nén, sẵn sàng upload (base64 không có tiền tố data:). */
export type LocalImage = {
  key: string
  mime: 'image/jpeg'
  data: string
  width: number
  height: number
  /** object URL để xem trước — nhớ revoke */
  url: string
}

const MAX_EDGE = 1600
const QUALITY = 0.78
/** Cạnh dài của ảnh làm việc khi cắt — đủ nét, không quá nặng bộ nhớ trên iPhone */
const WORK_EDGE = 2000

let seq = 0

function loadImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob)
  return new Promise((resolve, reject) => {
    const img = new Image()
    // <img> tự xoay theo EXIF (image-orientation: from-image mặc định)
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Không đọc được ảnh (định dạng không hỗ trợ?)'))
    }
    img.src = url
  })
}

function canvasOf(width: number, height: number) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ xử lý ảnh')
  return { canvas: c, ctx }
}

function drawScaled(img: HTMLImageElement | HTMLCanvasElement, maxEdge: number) {
  const w = img instanceof HTMLImageElement ? img.naturalWidth : img.width
  const h = img instanceof HTMLImageElement ? img.naturalHeight : img.height
  const scale = Math.min(1, maxEdge / Math.max(w, h))
  const out = canvasOf(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)))
  out.ctx.imageSmoothingQuality = 'high'
  out.ctx.drawImage(img, 0, 0, out.canvas.width, out.canvas.height)
  return out
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Không nén được ảnh'))), 'image/jpeg', QUALITY),
  )
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '')
    r.onerror = () => reject(new Error('Không đọc được ảnh'))
    r.readAsDataURL(blob)
  })
}

async function finalize(canvas: HTMLCanvasElement): Promise<LocalImage> {
  const blob = await toBlob(canvas)
  return {
    key: `local-${Date.now()}-${seq++}`,
    mime: 'image/jpeg',
    data: await blobToBase64(blob),
    width: canvas.width,
    height: canvas.height,
    url: URL.createObjectURL(blob),
  }
}

/** Ảnh thường (chọn từ thư viện): thu nhỏ cạnh dài ≤ 1600px + nén JPEG. */
export async function compressImage(blob: Blob): Promise<LocalImage> {
  const img = await loadImage(blob)
  return finalize(drawScaled(img, MAX_EDGE).canvas)
}

export function base64ToBlob(b64: string, mime = 'image/jpeg'): Blob {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

/** Phiên cắt ảnh: ảnh làm việc + 4 góc đoán sẵn. */
export type ScanSession = {
  canvas: HTMLCanvasElement
  width: number
  height: number
  /** data URL để hiển thị trong khung cắt (toạ độ khớp với canvas) */
  preview: string
  quad: Quad
  detected: boolean
}

export async function startScan(blob: Blob): Promise<ScanSession> {
  const img = await loadImage(blob)
  const work = drawScaled(img, WORK_EDGE)
  const small = drawScaled(work.canvas, 320)
  const { data } = small.ctx.getImageData(0, 0, small.canvas.width, small.canvas.height)
  const lum = new Uint8ClampedArray(small.canvas.width * small.canvas.height)
  for (let i = 0; i < lum.length; i++) {
    lum[i] = 0.299 * data[i * 4]! + 0.587 * data[i * 4 + 1]! + 0.114 * data[i * 4 + 2]!
  }
  const found = detectDocumentQuad(lum, small.canvas.width, small.canvas.height)
  const k = work.canvas.width / small.canvas.width
  const quad = found
    ? (found.map((p) => ({ x: p.x * k, y: p.y * k })) as Quad)
    : insetQuad(work.canvas.width, work.canvas.height)
  return {
    canvas: work.canvas,
    width: work.canvas.width,
    height: work.canvas.height,
    preview: work.canvas.toDataURL('image/jpeg', 0.85),
    quad,
    detected: Boolean(found),
  }
}

/** Nắn phẳng theo 4 góc (quad = null → giữ nguyên khung), tuỳ chọn làm rõ chữ, rồi nén. */
export async function finishScan(session: ScanSession, quad: Quad | null, enhance: boolean): Promise<LocalImage> {
  const srcCtx = session.canvas.getContext('2d', { willReadFrequently: true })!
  let out: HTMLCanvasElement
  if (quad) {
    const size = outputSize(quad, MAX_EDGE)
    const src = srcCtx.getImageData(0, 0, session.width, session.height)
    const pixels = warpPerspective(src, quad, size)
    if (enhance) enhanceDocument(pixels)
    const dst = canvasOf(size.width, size.height)
    dst.ctx.putImageData(new ImageData(pixels, size.width, size.height), 0, 0)
    out = dst.canvas
  } else {
    const scaled = drawScaled(session.canvas, MAX_EDGE)
    if (enhance) {
      const id = scaled.ctx.getImageData(0, 0, scaled.canvas.width, scaled.canvas.height)
      enhanceDocument(id.data)
      scaled.ctx.putImageData(id, 0, 0)
    }
    out = scaled.canvas
  }
  return finalize(out)
}
