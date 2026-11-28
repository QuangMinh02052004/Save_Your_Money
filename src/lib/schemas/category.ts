import { z } from 'zod'
import { txTypeSchema, type TxType } from './common.js'

/** Tên icon lucide được phép (client map sang component trong features/categories/icons.tsx) */
export const CATEGORY_ICONS = [
  'utensils',
  'coffee',
  'car',
  'bus',
  'fuel',
  'house',
  'receipt',
  'zap',
  'wifi',
  'smartphone',
  'gamepad-2',
  'film',
  'music',
  'heart-pulse',
  'pill',
  'graduation-cap',
  'book-open',
  'shopping-bag',
  'shirt',
  'gift',
  'baby',
  'dog',
  'plane',
  'dumbbell',
  'wallet',
  'trending-up',
  'piggy-bank',
  'briefcase',
  'hand-coins',
  'circle-ellipsis',
  'circle-plus',
] as const
export type CategoryIcon = (typeof CATEGORY_ICONS)[number]

export const CATEGORY_COLORS = [
  '#f97316',
  '#ef4444',
  '#ec4899',
  '#a855f7',
  '#8b5cf6',
  '#6366f1',
  '#3b82f6',
  '#06b6d4',
  '#14b8a6',
  '#10b981',
  '#22c55e',
  '#84cc16',
  '#eab308',
  '#f59e0b',
  '#78716c',
  '#64748b',
] as const

export const categoryCreateSchema = z.object({
  name: z.string().trim().min(1, 'Vui lòng nhập tên').max(40, 'Tên tối đa 40 ký tự'),
  type: txTypeSchema,
  icon: z.enum(CATEGORY_ICONS, { error: 'Icon không hợp lệ' }),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Màu không hợp lệ'),
})
export type CategoryCreateInput = z.infer<typeof categoryCreateSchema>

/** Không cho đổi type (giao dịch đã gắn sẽ sai loại). */
export const categoryUpdateSchema = categoryCreateSchema.omit({ type: true }).partial()
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>

export type Category = {
  id: string
  name: string
  type: TxType
  icon: CategoryIcon
  color: string
  isDefault: boolean
  isFallback: boolean
}

type Seed = Pick<Category, 'name' | 'type' | 'icon' | 'color' | 'isFallback'>

export const DEFAULT_CATEGORIES: readonly Seed[] = [
  { name: 'Ăn uống', type: 'expense', icon: 'utensils', color: '#f97316', isFallback: false },
  { name: 'Di chuyển', type: 'expense', icon: 'car', color: '#3b82f6', isFallback: false },
  { name: 'Nhà cửa', type: 'expense', icon: 'house', color: '#8b5cf6', isFallback: false },
  { name: 'Hoá đơn', type: 'expense', icon: 'receipt', color: '#eab308', isFallback: false },
  { name: 'Giải trí', type: 'expense', icon: 'gamepad-2', color: '#ec4899', isFallback: false },
  { name: 'Sức khoẻ', type: 'expense', icon: 'heart-pulse', color: '#ef4444', isFallback: false },
  { name: 'Giáo dục', type: 'expense', icon: 'graduation-cap', color: '#06b6d4', isFallback: false },
  { name: 'Mua sắm', type: 'expense', icon: 'shopping-bag', color: '#a855f7', isFallback: false },
  { name: 'Khác', type: 'expense', icon: 'circle-ellipsis', color: '#64748b', isFallback: true },
  { name: 'Lương', type: 'income', icon: 'wallet', color: '#10b981', isFallback: false },
  { name: 'Thưởng', type: 'income', icon: 'gift', color: '#22c55e', isFallback: false },
  { name: 'Đầu tư', type: 'income', icon: 'trending-up', color: '#14b8a6', isFallback: false },
  { name: 'Thu khác', type: 'income', icon: 'circle-plus', color: '#84cc16', isFallback: true },
]
