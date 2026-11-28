import { expect, test } from '@playwright/test'

/**
 * Luồng chính trên web: đăng ký → thêm giao dịch → đăng xuất → đăng nhập lại.
 * Cần API thật + DATABASE_URL (nên trỏ tới Neon branch dành cho test).
 */
const password = 'matkhau-e2e-123'

test('đăng ký, thêm giao dịch, đăng xuất và đăng nhập lại', async ({ page }) => {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`

  await page.goto('/register')
  await page.getByLabel('Tên hiển thị').fill('E2E Tester')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click()

  await expect(page.getByRole('heading', { name: /Chào Tester/ })).toBeVisible()

  // Thêm giao dịch qua bottom sheet (FAB trên mobile, nút sidebar trên desktop)
  await page.getByRole('button', { name: 'Thêm giao dịch' }).first().click()
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel('Số tiền').fill('125000')
  await expect(sheet.getByLabel('Số tiền')).toHaveValue('125.000')
  await sheet.getByRole('button', { name: 'Ăn uống' }).click()
  await sheet.getByLabel('Ghi chú').fill('Bún chả e2e')
  await sheet.getByRole('button', { name: 'Lưu' }).click()

  await expect(page.getByText('Đã thêm giao dịch')).toBeVisible()
  await expect(page.getByText('Bún chả e2e')).toBeVisible()
  await expect(page.getByText('−125.000 ₫').first()).toBeVisible()

  // Đăng xuất
  await page.getByRole('button', { name: 'E2E Tester' }).first().click()
  await page.getByRole('menuitem', { name: 'Đăng xuất' }).click()
  await expect(page).toHaveURL(/\/login$/)

  // Đăng nhập lại → dữ liệu vẫn còn
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await page.getByRole('link', { name: 'Giao dịch' }).first().click()
  await expect(page.getByText('Bún chả e2e')).toBeVisible()
})

test('sai mật khẩu → báo lỗi, không vào app', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('khong-ton-tai@example.com')
  await page.getByLabel('Mật khẩu', { exact: true }).fill('sai-mat-khau')
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page.getByRole('alert')).toContainText('Email hoặc mật khẩu không đúng')
  await expect(page).toHaveURL(/\/login$/)
})

test('chưa đăng nhập → chuyển về /login', async ({ page }) => {
  await page.goto('/reports')
  await expect(page).toHaveURL(/\/login$/)
})
