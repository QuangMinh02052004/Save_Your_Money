import { PiggyBank } from 'lucide-react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './store'

export function SplashScreen() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <PiggyBank className="text-primary size-12 animate-pulse" aria-label="Đang tải" />
    </div>
  )
}

export function RequireAuth() {
  const status = useAuth((s) => s.status)
  const location = useLocation()
  if (status === 'loading') return <SplashScreen />
  if (status === 'anonymous') {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }
  return <Outlet />
}

export function PublicOnly() {
  const status = useAuth((s) => s.status)
  if (status === 'loading') return <SplashScreen />
  if (status === 'authenticated') return <Navigate to="/" replace />
  return <Outlet />
}
