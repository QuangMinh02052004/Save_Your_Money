import { beforeEach, describe, expect, it } from 'vitest'
import { MAX_ATTACHMENTS_PER_TX, sniffImageMime } from '../src/lib/schemas/attachment'
import type { Transaction } from '../src/lib/schemas/transaction'
import { createApp } from '../src/server/app'
import { fakeDeps, makeFakeStore, type FakeStore } from './fakes'

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6]).toString('base64')
const GIF = Buffer.from('GIF89a-not-allowed').toString('base64')

describe('sniffImageMime', () => {
  it('nhận JPEG/PNG/WebP theo magic bytes', () => {
    expect(sniffImageMime(new Uint8Array([0xff, 0xd8, 0xff, 0xdb]))).toBe('image/jpeg')
    expect(sniffImageMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d]))).toBe('image/png')
    expect(sniffImageMime(new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 '))).toBe('image/webp')
    expect(sniffImageMime(new TextEncoder().encode('<svg onload=alert(1)>'))).toBeNull()
  })
})

describe('attachment routes', () => {
  let store: FakeStore
  let app: ReturnType<typeof createApp>

  const req = (method: string, path: string, token: string, body?: unknown) =>
    app.request(`/api${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })

  async function register(email: string) {
    const res = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'U', email, password: 'matkhau123' }),
    })
    return ((await res.json()) as { accessToken: string }).accessToken
  }

  async function newTx(token: string) {
    const userId = store.users.at(-1)!.id
    const cat = store.categories.find((c) => c.userId === userId && c.type === 'expense')!
    const res = await req('POST', '/transactions', token, {
      amount: 50_000,
      type: 'expense',
      categoryId: cat.id,
      occurredAt: '2026-12-01T12:00:00+07:00',
    })
    return ((await res.json()) as { transaction: Transaction }).transaction
  }

  beforeEach(() => {
    store = makeFakeStore()
    app = createApp(fakeDeps(store))
  })

  it('upload → đếm trong giao dịch → tải về đúng byte + content-type → xoá', async () => {
    const a = await register('a@x.vn')
    const tx = await newTx(a)
    // client khai PNG nhưng nội dung là JPEG → server lưu theo nội dung thật
    const up = await req('POST', `/transactions/${tx.id}/attachments`, a, { mime: 'image/png', data: JPEG, width: 10, height: 20 })
    expect(up.status).toBe(201)
    const meta = (await up.json()) as { id: string; mime: string; byteSize: number }
    expect(meta).toMatchObject({ mime: 'image/jpeg', byteSize: 10 })

    const list = await req('GET', '/transactions?limit=5', a)
    expect(((await list.json()) as { items: Transaction[] }).items[0]?.attachmentCount).toBe(1)

    const img = await req('GET', `/attachments/${meta.id}`, a)
    expect(img.status).toBe(200)
    expect(img.headers.get('Content-Type')).toBe('image/jpeg')
    expect(Buffer.from(await img.arrayBuffer()).toString('base64')).toBe(JPEG)

    expect((await req('DELETE', `/attachments/${meta.id}`, a)).status).toBe(204)
    expect((await req('GET', `/attachments/${meta.id}`, a)).status).toBe(404)
  })

  it('từ chối tệp không phải ảnh hợp lệ', async () => {
    const a = await register('a@x.vn')
    const tx = await newTx(a)
    const res = await req('POST', `/transactions/${tx.id}/attachments`, a, { mime: 'image/jpeg', data: GIF, width: 1, height: 1 })
    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ error: { code: 'INVALID_IMAGE' } })
  })

  it(`tối đa ${MAX_ATTACHMENTS_PER_TX} ảnh mỗi giao dịch`, async () => {
    const a = await register('a@x.vn')
    const tx = await newTx(a)
    const body = { mime: 'image/jpeg', data: JPEG, width: 1, height: 1 }
    for (let i = 0; i < MAX_ATTACHMENTS_PER_TX; i++) {
      expect((await req('POST', `/transactions/${tx.id}/attachments`, a, body)).status).toBe(201)
    }
    expect((await req('POST', `/transactions/${tx.id}/attachments`, a, body)).status).toBe(409)
  })

  it('user khác không xem/xoá/upload được ảnh của mình', async () => {
    const a = await register('a@x.vn')
    const tx = await newTx(a)
    const up = await req('POST', `/transactions/${tx.id}/attachments`, a, { mime: 'image/jpeg', data: JPEG, width: 1, height: 1 })
    const { id } = (await up.json()) as { id: string }

    const b = await register('b@x.vn')
    expect((await req('GET', `/attachments/${id}`, b)).status).toBe(404)
    expect((await req('DELETE', `/attachments/${id}`, b)).status).toBe(404)
    expect((await req('GET', `/transactions/${tx.id}/attachments`, b)).status).toBe(404)
    expect(
      (await req('POST', `/transactions/${tx.id}/attachments`, b, { mime: 'image/jpeg', data: JPEG, width: 1, height: 1 })).status,
    ).toBe(404)
  })

  it('xoá giao dịch → xoá luôn ảnh', async () => {
    const a = await register('a@x.vn')
    const tx = await newTx(a)
    await req('POST', `/transactions/${tx.id}/attachments`, a, { mime: 'image/jpeg', data: JPEG, width: 1, height: 1 })
    expect(store.attachments).toHaveLength(1)
    await req('DELETE', `/transactions/${tx.id}`, a)
    expect(store.attachments).toHaveLength(0)
  })
})
