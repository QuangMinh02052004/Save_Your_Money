import { z } from 'zod'

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Email không hợp lệ').max(254, 'Email quá dài'))

/** bcrypt chỉ dùng 72 byte đầu */
const password = z
  .string()
  .min(8, 'Mật khẩu tối thiểu 8 ký tự')
  .max(72, 'Mật khẩu tối đa 72 ký tự')

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Vui lòng nhập tên').max(60, 'Tên tối đa 60 ký tự'),
  email,
  password,
})
export type RegisterInput = z.infer<typeof registerSchema>

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Vui lòng nhập mật khẩu').max(72),
})
export type LoginInput = z.infer<typeof loginSchema>

export const refreshSchema = z.object({
  refreshToken: z.string().min(20).max(2048),
})
export type RefreshInput = z.infer<typeof refreshSchema>

export type AuthTokens = { accessToken: string; refreshToken: string }

export type PublicUser = { id: string; email: string; name: string; createdAt: string }

export type AuthResponse = AuthTokens & { user: PublicUser }
