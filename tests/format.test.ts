import { describe, expect, it } from 'vitest'
import {
  formatCompactVND,
  formatDate,
  formatNumber,
  formatPercent,
  formatVND,
  parseVND,
} from '@/lib/format'

describe('formatVND', () => {
  it('định dạng vi-VN với dấu chấm và ₫', () => {
    expect(formatVND(1_000_000)).toBe('1.000.000 ₫')
    expect(formatVND(0)).toBe('0 ₫')
    expect(formatVND(999)).toBe('999 ₫')
  })
  it('làm tròn số lẻ', () => {
    expect(formatVND(1234.6)).toBe('1.235 ₫')
  })
  it('số âm', () => {
    expect(formatVND(-50_000)).toBe('-50.000 ₫')
  })
})

describe('formatNumber / parseVND', () => {
  it('round-trip', () => {
    expect(formatNumber(25_500_000)).toBe('25.500.000')
    expect(parseVND('25.500.000')).toBe(25_500_000)
  })
  it('bỏ ký tự không phải số', () => {
    expect(parseVND('1.000.000 ₫')).toBe(1_000_000)
    expect(parseVND('1,000,000')).toBe(1_000_000)
  })
  it('null khi rỗng hoặc vượt safe integer', () => {
    expect(parseVND('')).toBeNull()
    expect(parseVND('abc')).toBeNull()
    expect(parseVND('99999999999999999999')).toBeNull()
  })
})

describe('formatCompactVND', () => {
  it('rút gọn theo đơn vị tiếng Việt', () => {
    expect(formatCompactVND(500)).toBe('500')
    expect(formatCompactVND(15_000)).toBe('15 k')
    expect(formatCompactVND(1_250_000)).toBe('1,25 tr')
    expect(formatCompactVND(3_500_000_000)).toBe('3,5 tỷ')
    expect(formatCompactVND(-2_000_000)).toBe('-2 tr')
  })
})

describe('formatDate / formatPercent', () => {
  it('ngày dd/MM/yyyy và tên tháng tiếng Việt', () => {
    expect(formatDate(new Date(2026, 10, 28))).toBe('28/11/2026')
    expect(formatDate(new Date(2026, 10, 28), 'MMMM')).toBe('tháng 11')
  })
  it('phần trăm dấu phẩy thập phân', () => {
    expect(formatPercent(0.8234)).toBe('82,3%')
    expect(formatPercent(1)).toBe('100%')
  })
})

describe('formatVND theo kiểu hiển thị', () => {
  it('symbol / code / short', () => {
    expect(formatVND(1_500_000, 'symbol')).toBe('1.500.000 ₫')
    expect(formatVND(1_500_000, 'code')).toBe('1.500.000 VND')
    expect(formatVND(1_500_000, 'short')).toBe('1.500.000đ')
    expect(formatVND(-2_000, 'short')).toBe('-2.000đ')
  })
})
