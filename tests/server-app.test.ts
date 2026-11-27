import { describe, expect, it } from 'vitest'
import { createApp } from '../src/server/app'
import { buildAllowedOrigins, resolveOrigin } from '../src/server/cors'

describe('CORS origins', () => {
  it('gồm origin web, Capacitor Android và dev khi không phải prod', () => {
    const allowed = buildAllowedOrigins('https://stk.vercel.app/, https://stk.vn', false)
    expect(allowed).toEqual(
      expect.arrayContaining([
        'https://stk.vercel.app',
        'https://stk.vn',
        'https://localhost',
        'http://localhost',
        'http://localhost:5173',
      ]),
    )
  })
  it('prod không có origin dev', () => {
    expect(buildAllowedOrigins('https://stk.vercel.app', true)).not.toContain(
      'http://localhost:5173',
    )
  })
  it('chặn origin lạ', () => {
    const allowed = buildAllowedOrigins('https://stk.vercel.app', true)
    expect(resolveOrigin('https://evil.com', allowed)).toBeNull()
    expect(resolveOrigin('https://localhost', allowed)).toBe('https://localhost')
    expect(resolveOrigin(undefined, allowed)).toBeNull()
  })
})

describe('Hono app', () => {
  const app = createApp()

  it('GET /api/health trả ok (không chạm DB)', async () => {
    const res = await app.request('/api/health')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
  })

  it('route lạ trả 404 JSON', async () => {
    const res = await app.request('/api/khong-ton-tai')
    expect(res.status).toBe(404)
    expect(await res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } })
  })

  it('preflight từ Capacitor Android được phép', async () => {
    const res = await app.request('/api/health', {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://localhost',
        'Access-Control-Request-Method': 'POST',
      },
    })
    expect(res.headers.get('access-control-allow-origin')).toBe('https://localhost')
  })
})
