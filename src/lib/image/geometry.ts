/** Toán thuần cho "quét tài liệu" trên web: tìm 4 góc tờ giấy + nắn phối cảnh. Không đụng DOM → test được. */

export type Point = { x: number; y: number }
/** Thứ tự: trên-trái, trên-phải, dưới-phải, dưới-trái */
export type Quad = [Point, Point, Point, Point]

export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

/** Khung mặc định thụt vào `inset` (tỉ lệ) mỗi cạnh. */
export function insetQuad(w: number, h: number, inset = 0.06): Quad {
  const dx = w * inset
  const dy = h * inset
  return [
    { x: dx, y: dy },
    { x: w - dx, y: dy },
    { x: w - dx, y: h - dy },
    { x: dx, y: h - dy },
  ]
}

/** Ngưỡng Otsu cho mảng độ sáng 0–255. */
export function otsuThreshold(lum: Uint8Array | Uint8ClampedArray): number {
  const hist = new Array<number>(256).fill(0)
  for (const v of lum) hist[v]!++
  const total = lum.length
  let sumAll = 0
  for (let i = 0; i < 256; i++) sumAll += i * hist[i]!
  let sumB = 0
  let wB = 0
  let best = 0
  let threshold = 127
  for (let t = 0; t < 256; t++) {
    wB += hist[t]!
    if (wB === 0) continue
    const wF = total - wB
    if (wF === 0) break
    sumB += t * hist[t]!
    const mB = sumB / wB
    const mF = (sumAll - sumB) / wF
    const between = wB * wF * (mB - mF) ** 2
    if (between > best) {
      best = between
      threshold = t
    }
  }
  return threshold
}

/**
 * Đoán 4 góc tờ giấy (sáng hơn nền) trên ảnh độ sáng w×h: ngưỡng Otsu → vùng sáng liên thông lớn nhất
 * → góc = điểm cực trị theo x+y và x−y. Trả null nếu không chắc (vùng quá nhỏ/gần như cả ảnh).
 */
export function detectDocumentQuad(lum: Uint8Array | Uint8ClampedArray, w: number, h: number): Quad | null {
  const t = otsuThreshold(lum)
  const n = w * h
  const label = new Int32Array(n).fill(-1)
  const stack = new Int32Array(n)
  let bestSize = 0
  let bestLabel = -1
  let current = 0
  for (let start = 0; start < n; start++) {
    if (label[start] !== -1 || lum[start]! <= t) continue
    let size = 0
    let top = 0
    stack[top++] = start
    label[start] = current
    while (top > 0) {
      const p = stack[--top]!
      size++
      const x = p % w
      const neighbors = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]
      for (const q of neighbors) {
        if (q < 0 || q >= n || label[q] !== -1 || lum[q]! <= t) continue
        label[q] = current
        stack[top++] = q
      }
    }
    if (size > bestSize) {
      bestSize = size
      bestLabel = current
    }
    current++
  }
  const frac = bestSize / n
  if (bestLabel < 0 || frac < 0.08 || frac > 0.97) return null

  let tl = { x: 0, y: 0, s: Infinity }
  let br = { x: 0, y: 0, s: -Infinity }
  let tr = { x: 0, y: 0, s: -Infinity }
  let bl = { x: 0, y: 0, s: Infinity }
  for (let p = 0; p < n; p++) {
    if (label[p] !== bestLabel) continue
    const x = p % w
    const y = (p - x) / w
    const sum = x + y
    const diff = x - y
    if (sum < tl.s) tl = { x, y, s: sum }
    if (sum > br.s) br = { x, y, s: sum }
    if (diff > tr.s) tr = { x, y, s: diff }
    if (diff < bl.s) bl = { x, y, s: diff }
  }
  const quad: Quad = [tl, tr, br, bl].map(({ x, y }) => ({ x, y })) as Quad
  // Tứ giác suy biến (2 góc trùng nhau) → không tin
  const minSide = Math.min(dist(quad[0], quad[1]), dist(quad[1], quad[2]), dist(quad[2], quad[3]), dist(quad[3], quad[0]))
  if (minSide < Math.min(w, h) * 0.15) return null
  return quad
}

/** Kích thước ảnh sau khi nắn: cạnh dài nhất của tứ giác, giới hạn cạnh dài ≤ maxEdge. */
export function outputSize(q: Quad, maxEdge: number): { width: number; height: number } {
  const width = Math.max(dist(q[0], q[1]), dist(q[3], q[2]))
  const height = Math.max(dist(q[0], q[3]), dist(q[1], q[2]))
  const scale = Math.min(1, maxEdge / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** Giải Ax = b (Gauss có chọn trụ). */
function solve(A: number[][], b: number[]): number[] {
  const n = b.length
  const M = A.map((row, i) => [...row, b[i]!])
  for (let c = 0; c < n; c++) {
    let pivot = c
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[pivot]![c]!)) pivot = r
    ;[M[c], M[pivot]] = [M[pivot]!, M[c]!]
    const pv = M[c]![c]!
    if (Math.abs(pv) < 1e-12) throw new Error('Tứ giác không hợp lệ')
    for (let r = 0; r < n; r++) {
      if (r === c) continue
      const f = M[r]![c]! / pv
      for (let k = c; k <= n; k++) M[r]![k]! -= f * M[c]![k]!
    }
  }
  return M.map((row, i) => row[n]! / row[i]!)
}

/**
 * Ma trận đồng nhất (homography) 3×3 (dạng 8 hệ số, h33 = 1) biến 4 điểm `from` thành 4 điểm `to`.
 */
export function homography(from: Quad, to: Quad): number[] {
  const A: number[][] = []
  const b: number[] = []
  for (let i = 0; i < 4; i++) {
    const { x, y } = from[i]!
    const { x: u, y: v } = to[i]!
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y])
    b.push(u)
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y])
    b.push(v)
  }
  return solve(A, b)
}

export function applyHomography(h: number[], p: Point): Point {
  const [a, b, c, d, e, f, g, k] = h as [number, number, number, number, number, number, number, number]
  const w = g * p.x + k * p.y + 1
  return { x: (a * p.x + b * p.y + c) / w, y: (d * p.x + e * p.y + f) / w }
}

/**
 * Nắn tứ giác `quad` trên ảnh nguồn RGBA thành ảnh chữ nhật out.width×out.height (lấy mẫu song tuyến).
 */
export function warpPerspective(
  src: { data: Uint8ClampedArray; width: number; height: number },
  quad: Quad,
  out: { width: number; height: number },
): Uint8ClampedArray<ArrayBuffer> {
  const { width: W, height: H } = out
  const rect: Quad = [
    { x: 0, y: 0 },
    { x: W - 1, y: 0 },
    { x: W - 1, y: H - 1 },
    { x: 0, y: H - 1 },
  ]
  const [a, b, c, d, e, f, g, k] = homography(rect, quad) as [number, number, number, number, number, number, number, number]
  const dst = new Uint8ClampedArray(W * H * 4)
  const sw = src.width
  const sh = src.height
  const s = src.data
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const w = g * x + k * y + 1
      let sx = (a * x + b * y + c) / w
      let sy = (d * x + e * y + f) / w
      sx = Math.min(Math.max(sx, 0), sw - 1)
      sy = Math.min(Math.max(sy, 0), sh - 1)
      const x0 = Math.floor(sx)
      const y0 = Math.floor(sy)
      const x1 = Math.min(x0 + 1, sw - 1)
      const y1 = Math.min(y0 + 1, sh - 1)
      const fx = sx - x0
      const fy = sy - y0
      const i00 = (y0 * sw + x0) * 4
      const i10 = (y0 * sw + x1) * 4
      const i01 = (y1 * sw + x0) * 4
      const i11 = (y1 * sw + x1) * 4
      const o = (y * W + x) * 4
      for (let ch = 0; ch < 3; ch++) {
        const top = s[i00 + ch]! * (1 - fx) + s[i10 + ch]! * fx
        const bottom = s[i01 + ch]! * (1 - fx) + s[i11 + ch]! * fx
        dst[o + ch] = top * (1 - fy) + bottom * fy
      }
      dst[o + 3] = 255
    }
  }
  return dst
}

/** "Làm rõ chữ": chuyển xám + kéo giãn tương phản theo phân vị 2%–90% → nền giấy thành trắng, chữ đậm. */
export function enhanceDocument(rgba: Uint8ClampedArray): void {
  const n = rgba.length / 4
  const gray = new Uint8Array(n)
  const hist = new Array<number>(256).fill(0)
  for (let i = 0; i < n; i++) {
    const v = Math.round(0.299 * rgba[i * 4]! + 0.587 * rgba[i * 4 + 1]! + 0.114 * rgba[i * 4 + 2]!)
    gray[i] = v
    hist[v]!++
  }
  const pct = (p: number) => {
    let acc = 0
    for (let v = 0; v < 256; v++) {
      acc += hist[v]!
      if (acc >= n * p) return v
    }
    return 255
  }
  const lo = pct(0.02)
  const hi = Math.max(lo + 1, pct(0.9))
  for (let i = 0; i < n; i++) {
    const v = Math.min(255, Math.max(0, ((gray[i]! - lo) * 255) / (hi - lo)))
    rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = v
    rgba[i * 4 + 3] = 255
  }
}
