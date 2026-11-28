import { RouterProvider } from 'react-router-dom'
import { useMoneyDisplay } from '@/features/settings/api'
import { Providers } from './providers'
import { router } from './router'

export function App() {
  // Đổi định dạng tiền → remount để mọi số tiền vẽ lại (URL hiện tại giữ nguyên)
  const display = useMoneyDisplay((s) => s.display)
  return (
    <Providers>
      <RouterProvider key={display} router={router} />
    </Providers>
  )
}
