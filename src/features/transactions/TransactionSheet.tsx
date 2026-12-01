import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { ResponsiveSheet } from '@/components/common/ResponsiveSheet'
import { attachmentKeys, syncAttachments } from '@/features/attachments/api'
import { useCategoryMap } from '@/features/categories/api'
import { vi } from '@/lib/i18n/vi'
import type { TransactionInput } from '@/lib/schemas/transaction'
import { announceBudgetAlerts, txKeys, useDeleteTransaction, useSaveTransaction } from './api'
import { TransactionForm, type AttachmentChanges } from './TransactionForm'
import { useTransactionSheet } from './sheet-store'

/** Gắn 1 lần trong AppShell. */
export function TransactionSheet() {
  const { open, editing, defaultType, close } = useTransactionSheet()
  const save = useSaveTransaction()
  const remove = useDeleteTransaction()
  const categories = useCategoryMap()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [uploading, setUploading] = useState(false)
  const qc = useQueryClient()

  const handleSubmit = async (input: TransactionInput, files: AttachmentChanges) => {
    try {
      const res = await save.mutateAsync(editing ? { id: editing.id, input } : { input })
      const txId = res.transaction.id
      if (files.added.length + files.removed.length > 0) {
        setUploading(true)
        const toastId = toast.loading('Đang lưu ảnh…')
        const failed = await syncAttachments(txId, files.added, files.removed, (done, total) =>
          toast.loading(`Đang lưu ảnh ${done}/${total}…`, { id: toastId }),
        )
        toast.dismiss(toastId)
        setUploading(false)
        if (failed > 0) toast.error(`${failed} ảnh chưa lưu được, hãy thử thêm lại`)
        await Promise.all([
          qc.invalidateQueries({ queryKey: txKeys.all }),
          qc.invalidateQueries({ queryKey: attachmentKeys.list(txId) }),
        ])
      }
      toast.success(editing ? vi.tx.updated : vi.tx.created)
      announceBudgetAlerts(res.alerts, (id) =>
        id ? (categories.get(id)?.name ?? vi.tx.category) : 'Tổng chi tiêu',
      )
      close()
    } catch (err) {
      setUploading(false)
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
            submitting={save.isPending || uploading}
            deleting={remove.isPending}
            onSubmit={(input, files) => void handleSubmit(input, files)}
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
