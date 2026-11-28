import { create } from 'zustand'
import type { TxType } from '@/lib/schemas/common'
import type { Transaction } from '@/lib/schemas/transaction'

type SheetState = {
  open: boolean
  editing: Transaction | null
  defaultType: TxType
  openNew: (type?: TxType) => void
  openEdit: (tx: Transaction) => void
  close: () => void
}

/** Sheet thêm/sửa giao dịch dùng chung toàn app (FAB, danh sách, dashboard). */
export const useTransactionSheet = create<SheetState>((set) => ({
  open: false,
  editing: null,
  defaultType: 'expense',
  openNew: (type = 'expense') => set({ open: true, editing: null, defaultType: type }),
  openEdit: (tx) => set({ open: true, editing: tx, defaultType: tx.type }),
  close: () => set({ open: false }),
}))
