import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { api } from '@/lib/api-client'
import type { Category, CategoryCreateInput, CategoryUpdateInput } from '@/lib/schemas/category'

export const categoryKeys = { all: ['categories'] as const }

export function useCategories() {
  return useQuery({
    queryKey: categoryKeys.all,
    queryFn: () => api.get<{ items: Category[] }>('/categories').then((r) => r.items),
    staleTime: 5 * 60_000,
  })
}

/** Map id → category để tra nhanh trong danh sách giao dịch */
export function useCategoryMap() {
  const { data } = useCategories()
  return useMemo(() => new Map((data ?? []).map((c) => [c.id, c])), [data])
}

export function useSaveCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: { id?: string; input: CategoryCreateInput | CategoryUpdateInput }) =>
      args.id
        ? api.patch<Category>(`/categories/${args.id}`, args.input)
        : api.post<Category>('/categories', args.input),
    onSuccess: () => qc.invalidateQueries({ queryKey: categoryKeys.all }),
  })
}

export function useDeleteCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete<void>(`/categories/${id}`),
    onSuccess: () => {
      // giao dịch/ngân sách/báo cáo đều có thể đổi
      void qc.invalidateQueries()
    },
  })
}
