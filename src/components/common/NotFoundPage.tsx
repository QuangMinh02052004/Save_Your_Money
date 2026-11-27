import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { vi } from '@/lib/i18n/vi'

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-center gap-4 py-24 text-center">
      <p className="text-muted-foreground text-6xl font-bold">404</p>
      <p>{vi.common.notFound}</p>
      <Button asChild>
        <Link to="/">{vi.common.backHome}</Link>
      </Button>
    </div>
  )
}
