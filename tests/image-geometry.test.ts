import { describe, expect, it } from 'vitest'
import {
  applyHomography,
  detectDocumentQuad,
  enhanceDocument,
  homography,
  otsuThreshold,
  outputSize,
  warpPerspective,
  type Quad,
} from '../src/lib/image/geometry'

/** Ảnh nền tối 100×80 với "tờ giấy" sáng là tứ giác cho trước (kiểm tra điểm trong tứ giác lồi). */
function syntheticPhoto(quad: Quad, w = 100, h = 80) {
  const inside = (x: number, y: number) =>
    quad.every((a, i) => {
      const b = quad[(i + 1) % 4]!
      return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) >= 0
    })
  const lum = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) lum[y * w + x] = inside(x, y) ? 230 : 40
  return lum
}

describe('image geometry', () => {
  it('otsu tách 2 cụm', () => {
    const t = otsuThreshold(new Uint8Array([10, 12, 11, 200, 210, 205]))
    expect(t).toBeGreaterThanOrEqual(12)
    expect(t).toBeLessThan(200)
  })

  it('tìm đúng 4 góc tờ giấy bị chụp nghiêng', () => {
    const paper: Quad = [
      { x: 20, y: 10 },
      { x: 85, y: 15 },
      { x: 80, y: 70 },
      { x: 12, y: 62 },
    ]
    const found = detectDocumentQuad(syntheticPhoto(paper), 100, 80)
    expect(found).not.toBeNull()
    found!.forEach((p, i) => {
      expect(Math.abs(p.x - paper[i]!.x)).toBeLessThanOrEqual(2)
      expect(Math.abs(p.y - paper[i]!.y)).toBeLessThanOrEqual(2)
    })
  })

  it('không đoán bừa khi cả ảnh đồng màu', () => {
    expect(detectDocumentQuad(new Uint8Array(100 * 80).fill(128), 100, 80)).toBeNull()
  })

  it('homography đưa 4 góc chữ nhật về đúng 4 góc tứ giác', () => {
    const rect: Quad = [
      { x: 0, y: 0 },
      { x: 9, y: 0 },
      { x: 9, y: 9 },
      { x: 0, y: 9 },
    ]
    const quad: Quad = [
      { x: 2, y: 1 },
      { x: 30, y: 4 },
      { x: 28, y: 25 },
      { x: 1, y: 22 },
    ]
    const h = homography(rect, quad)
    rect.forEach((p, i) => {
      const q = applyHomography(h, p)
      expect(q.x).toBeCloseTo(quad[i]!.x, 6)
      expect(q.y).toBeCloseTo(quad[i]!.y, 6)
    })
  })

  it('warpPerspective lấy đúng vùng trong tứ giác', () => {
    // ảnh 4×4: nửa trái đen, nửa phải trắng; cắt nửa phải → toàn trắng
    const w = 4
    const data = new Uint8ClampedArray(w * w * 4)
    for (let y = 0; y < w; y++)
      for (let x = 0; x < w; x++) data.fill(x >= 2 ? 255 : 0, (y * w + x) * 4, (y * w + x) * 4 + 4)
    const quad: Quad = [
      { x: 2, y: 0 },
      { x: 3, y: 0 },
      { x: 3, y: 3 },
      { x: 2, y: 3 },
    ]
    const out = warpPerspective({ data, width: w, height: w }, quad, { width: 2, height: 4 })
    expect([...out].filter((_, i) => i % 4 !== 3).every((v) => v === 255)).toBe(true)
  })

  it('outputSize giới hạn cạnh dài', () => {
    const q: Quad = [
      { x: 0, y: 0 },
      { x: 3000, y: 0 },
      { x: 3000, y: 2000 },
      { x: 0, y: 2000 },
    ]
    expect(outputSize(q, 1500)).toEqual({ width: 1500, height: 1000 })
  })

  it('enhanceDocument: nền giấy thành trắng, chữ thành tối', () => {
    const px = new Uint8ClampedArray(100 * 4)
    for (let i = 0; i < 100; i++) px.fill(i < 10 ? 60 : 180, i * 4, i * 4 + 4)
    enhanceDocument(px)
    expect(px[0]).toBe(0)
    expect(px[99 * 4]).toBe(255)
  })
})
