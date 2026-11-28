import { ArrowLeft, Lock, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { vi } from '@/lib/i18n/vi'
import type { Category } from '@/lib/schemas/category'
import type { TxType } from '@/lib/schemas/common'
import { useCategories, useDeleteCategory } from './api'
import { CategorySheet } from './CategorySheet'
import { CategoryIcon } from './icons'

export function CategoriesPage() {
  const [type, setType] = useState<TxType>('expense')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [deleting, setDeleting] = useState<Category | null>(null)
  const { data, isPending, isError, error, refetch } = useCategories()
  const remove = useDeleteCategory()

  const items = (data ?? []).filter((c) => c.type === type)
  const fallback = items.find((c) => c.isFallback)

  const openEditor = (c: Category | null) => {
    setEditing(c)
    setSheetOpen(true)
  }

  const confirmDelete = async () => {
    if (!deleting) return
    try {
      await remove.mutateAsync(deleting.id)
      toast.success(vi.common.deleted)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : vi.common.errorGeneric)
    } finally {
      setDeleting(null)
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" asChild aria-label={vi.nav.settings}>
          <Link to="/settings">
            <ArrowLeft />
          </Link>
        </Button>
        <h1 className="flex-1 text-2xl font-semibold">{vi.categories.title}</h1>
        <Button onClick={() => openEditor(null)}>
          <Plus />
          {vi.common.add}
        </Button>
      </div>

      <Tabs value={type} onValueChange={(v) => setType(v as TxType)}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="expense">{vi.tx.expense}</TabsTrigger>
          <TabsTrigger value="income">{vi.tx.income}</TabsTrigger>
        </TabsList>
      </Tabs>

      <Card className="gap-0 py-1">
        {isPending ? (
          <div className="px-4">
            <ListSkeleton rows={6} />
          </div>
        ) : isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : items.length === 0 ? (
          <EmptyState title={vi.common.empty} />
        ) : (
          <ul className="divide-y">
            {items.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-4 py-3">
                <button type="button" className="flex flex-1 items-center gap-3 text-left" onClick={() => openEditor(c)}>
                  <CategoryIcon icon={c.icon} color={c.color} />
                  <span className="font-medium">{c.name}</span>
                  {c.isDefault && <Badge variant="secondary">{vi.categories.default}</Badge>}
                </button>
                {c.isFallback ? (
                  <span className="text-muted-foreground p-2" title={vi.categories.fallbackLocked}>
                    <Lock className="size-4" />
                  </span>
                ) : (
                  <Button variant="ghost" size="icon" aria-label={vi.common.delete} onClick={() => setDeleting(c)}>
                    <Trash2 className="text-muted-foreground" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <CategorySheet open={sheetOpen} onOpenChange={setSheetOpen} editing={editing} type={type} />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting ? vi.categories.deleteConfirmTitle(deleting.name) : ''}
        description={vi.categories.deleteConfirmDesc(fallback?.name ?? 'Khác')}
        confirmLabel={vi.common.delete}
        onConfirm={() => void confirmDelete()}
      />
    </section>
  )
}
