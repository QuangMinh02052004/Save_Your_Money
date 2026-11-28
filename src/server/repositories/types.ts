import type { Category, CategoryCreateInput, CategoryUpdateInput } from '../../lib/schemas/category.js'

export type UserRow = {
  id: string
  email: string
  name: string
  passwordHash: string
  createdAt: Date
}

export type RefreshTokenRow = {
  id: string
  userId: string
  tokenHash: string
  expiresAt: Date
  revokedAt: Date | null
}

export interface UserRepo {
  findByEmail(email: string): Promise<UserRow | null>
  findById(id: string): Promise<UserRow | null>
  /** Tạo user + seed danh mục mặc định + settings trong 1 transaction. */
  createWithDefaults(input: { email: string; name: string; passwordHash: string }): Promise<UserRow>
}

export interface RefreshTokenRepo {
  insert(row: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void>
  findByHash(tokenHash: string): Promise<RefreshTokenRow | null>
  /**
   * Thu hồi token cũ + lưu token mới nguyên tử. Trả về false nếu token cũ đã bị thu hồi
   * trước đó (request song song / token bị dùng lại).
   */
  rotate(
    oldId: string,
    next: { userId: string; tokenHash: string; expiresAt: Date },
  ): Promise<boolean>
  revoke(tokenHash: string): Promise<void>
  revokeAllForUser(userId: string): Promise<void>
}

export interface CategoryRepo {
  list(userId: string): Promise<Category[]>
  findById(userId: string, id: string): Promise<Category | null>
  create(userId: string, input: CategoryCreateInput): Promise<Category>
  update(userId: string, id: string, input: CategoryUpdateInput): Promise<Category | null>
  /** Chuyển giao dịch sang danh mục fallback cùng loại rồi xoá. */
  removeAndReassign(userId: string, id: string, fallbackId: string): Promise<void>
  findFallback(userId: string, type: Category['type']): Promise<Category | null>
  existsByName(userId: string, type: Category['type'], name: string, excludeId?: string): Promise<boolean>
}
