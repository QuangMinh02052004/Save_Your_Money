import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { ResponsiveSheet } from '@/components/common/ResponsiveSheet'
import { useCategoryMap } from '@/features/categories/api'
import { vi } from '@/lib/i18n/vi'
import type { TransactionInput } from '@/lib/schemas/transaction'
import { announceBudgetAlerts, useDeleteTransaction, useSaveTransaction } from './api'
import { TransactionForm } from './TransactionForm'
import { useTransactionSheet } from './sheet-store'

/** Gắn 1 lần trong AppShell. */
export function TransactionSheet() {
  const { open, editing, defaultType, close } = useTransactionSheet()
  const save = useSaveTransaction()
  const remove = useDeleteTransaction()
  const categories = useCategoryMap()
  const [confirmOpen, setConfirmOpen] = useState(false)

  const handleSubmit = async (input: TransactionInput) => {
    try {
      const res = await save.mutateAsync(editing ? { id: editing.id, input } : { input })
      toast.success(editing ? vi.tx.updated : vi.tx.created)
      announceBudgetAlerts(res.alerts, (id) =>
        id ? (categories.get(id)?.name ?? vi.tx.category) : 'Tổng chi tiêu',
      )
      close()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : vi.common.errorGeneric)
    }
  }

  const handleDelete = async () => {
    if (!editing) return
    try {
      await remove.mutateAsync(editing.id)
      toast.success(vi.common.deleted)
      setConfirmOpen(false)
      close()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : vi.common.errorGeneric)
    }
  }

  return (
    <>
      <ResponsiveSheet
        open={open}
        onOpenChange={(o) => !o && close()}
        title={editing ? vi.tx.edit : vi.tx.add}
      >
        {open && (
          <TransactionForm
            // remount để reset form khi đổi giao dịch
            key={editing?.id ?? `new-${defaultType}`}
            editing={editing}
            defaultType={defaultType}
            submitting={save.isPending}
            deleting={remove.isPending}
            onSubmit={(input) => void handleSubmit(input)}
            onDelete={editing ? () => setConfirmOpen(true) : undefined}
          />
        )}
      </ResponsiveSheet>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={vi.tx.deleteConfirmTitle}
        description={vi.tx.deleteConfirmDesc}
        confirmLabel={vi.common.delete}
        onConfirm={() => void handleDelete()}
      />
    </>
  )
}
