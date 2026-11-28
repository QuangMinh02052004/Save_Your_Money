import type { CategoryTotal } from '@/lib/schemas/report'

export type FoldedTotal = Omit<CategoryTotal, 'categoryId'> & { categoryId: string | null }

/** Biểu đồ tròn tối đa `keep` lát + 1 lát "Khác" (không sinh thêm màu cho lát thứ 9+). */
export function foldCategories(items: CategoryTotal[], keep = 6): FoldedTotal[] {
  if (items.length <= keep + 1) return items
  const sorted = [...items].sort((a, b) => b.total - a.total)
  const rest = sorted.slice(keep)
  return [
    ...sorted.slice(0, keep),
    {
      categoryId: null,
      total: rest.reduce((s, x) => s + x.total, 0),
      count: rest.reduce((s, x) => s + x.count, 0),
    },
  ]
}
