import { Plus } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { vi } from '@/lib/i18n/vi'
import { useTransactionSheet } from './sheet-store'

/** Trang có hành động chính riêng (cài đặt, mục tiêu) không hiện FAB để khỏi che nội dung. */
const HIDDEN_ON = ['/settings', '/goals']

/** Nút + nổi phía trên bottom tab (chỉ mobile). */
export function AddTransactionFab() {
  const openNew = useTransactionSheet((s) => s.openNew)
  const { pathname } = useLocation()
  if (HIDDEN_ON.some((p) => pathname.startsWith(p))) return null
  return (
    <button
      type="button"
      onClick={() => openNew()}
      aria-label={vi.tx.add}
      className="bg-primary text-primary-foreground fixed right-4 bottom-[calc(5rem+var(--safe-area-inset-bottom,env(safe-area-inset-bottom)))] z-40 flex size-14 items-center justify-center rounded-full shadow-lg transition-transform active:scale-95 md:hidden"
    >
      <Plus className="size-7" />
    </button>
  )
}
