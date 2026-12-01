import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../src/server/app'
import { buildTransactionsCsv, csvCell } from '../src/server/services/csv'
import { fakeDeps, makeFakeStore, type FakeStore } from './fakes'

describe('csv', () => {
  it('escape dấu phẩy, ngoặc kép, xuống dòng', () => {
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('nói "chào"')).toBe('"nói ""chào"""')
    expect(csvCell('dòng 1\ndòng 2')).toBe('"dòng 1\ndòng 2"')
    expect(csvCell(null)).toBe('')
    expect(csvCell(150000)).toBe('150000')
  })

  it('chặn CSV injection', () => {
    expect(csvCell('=HYPERLINK("http://x")')).toBe(`"'=HYPERLINK(""http://x"")"`)
    expect(csvCell('+84 tiền')).toBe("'+84 tiền")
  })

  it('có BOM, header tiếng Việt, ngày theo múi giờ user', () => {
    const csv = buildTransactionsCsv(
      [
        {
          id: '1',
          attachmentCount: 0,
          amount: 45000,
          type: 'expense',
          categoryId: 'c1',
          note: 'Phở, quẩy',
          paymentMethod: 'e_wallet',
          occurredAt: '2026-11-27T18:30:00.000Z',
          createdAt: '2026-11-27T18:30:00.000Z',
        },
      ],
      [{ id: 'c1', name: 'Ăn uống', type: 'expense', icon: 'utensils', color: '#000000', isDefault: true, isFallback: false }],
      'Asia/Ho_Chi_Minh',
    )
    expect(csv.startsWith('﻿')).toBe(true)
    const lines = csv.slice(1).trim().split('\r\n')
    expect(lines[0]).toBe('Ngày,Loại,Danh mục,Số tiền (VND),Phương thức,Ghi chú')
    // 18:30 UTC = 01:30 ngày hôm sau giờ VN
    expect(lines[1]).toBe('28/11/2026 01:30,Chi tiêu,Ăn uống,45000,Ví điện tử,"Phở, quẩy"')
  })
})

describe('settings & account API', () => {
  let store: FakeStore
  let app: ReturnType<typeof createApp>
  beforeEach(() => {
    store = makeFakeStore()
    app = createApp(fakeDeps(store))
  })

  async function user() {
    const res = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'U', email: 'u@x.vn', password: 'matkhau123' }),
    })
    const { accessToken, user: u } = (await res.json()) as { accessToken: string; user: { id: string } }
    const call = (method: string, path: string, body?: unknown) =>
      app.request(`/api${path}`, {
        method,
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    return { call, userId: u.id }
  }

  it('cập nhật settings có validate', async () => {
    const { call } = await user()
    expect((await call('PATCH', '/settings', { theme: 'dark', notifyTime: '20:30' })).status).toBe(200)
    expect(await (await call('GET', '/settings')).json()).toMatchObject({ theme: 'dark', notifyTime: '20:30' })
    expect((await call('PATCH', '/settings', { notifyTime: '25:00' })).status).toBe(400)
    expect((await call('PATCH', '/settings', { timezone: 'Mars/Olympus' })).status).toBe(400)
  })

  it('xuất CSV trả text/csv có Content-Disposition', async () => {
    const { call } = await user()
    const res = await call('GET', '/account/export/transactions.csv')
    expect(res.headers.get('content-type')).toContain('text/csv')
    expect(res.headers.get('content-disposition')).toMatch(/so-tiet-kiem-\d{4}-\d{2}-\d{2}\.csv/)
  })

  it('xoá dữ liệu cần đúng cụm xác nhận; seed lại danh mục mặc định', async () => {
    const { call, userId } = await user()
    const cat = store.categories.find((c) => c.userId === userId && c.name === 'Ăn uống')!
    await call('POST', '/transactions', { amount: 1000, type: 'expense', categoryId: cat.id, occurredAt: '2026-11-01T00:00:00Z' })
    await call('POST', '/categories', { name: 'Cà phê', type: 'expense', icon: 'coffee', color: '#112233' })

    expect((await call('DELETE', '/account/data', { confirm: 'xoa' })).status).toBe(400)
    expect((await call('DELETE', '/account/data', { confirm: 'XOÁ DỮ LIỆU' })).status).toBe(204)
    expect(store.transactions.filter((t) => t.userId === userId)).toHaveLength(0)
    const cats = store.categories.filter((c) => c.userId === userId)
    expect(cats).toHaveLength(13)
    expect(cats.some((c) => c.name === 'Cà phê')).toBe(false)
  })
})
