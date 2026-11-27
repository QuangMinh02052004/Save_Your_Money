import { Construction } from 'lucide-react'
import { vi } from '@/lib/i18n/vi'

export function PlaceholderPage({ title }: { title: string }) {
  return (
    <section>
      <h1 className="mb-6 text-2xl font-semibold">{title}</h1>
      <div className="text-muted-foreground flex flex-col items-center gap-3 rounded-xl border border-dashed py-16 text-center">
        <Construction className="size-8" />
        <p>{vi.common.comingSoon}</p>
      </div>
    </section>
  )
}
