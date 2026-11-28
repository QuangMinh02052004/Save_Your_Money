import { createBrowserRouter } from 'react-router-dom'
import { NotFoundPage } from '@/components/common/NotFoundPage'
import { PlaceholderPage } from '@/components/common/PlaceholderPage'
import { PublicOnly, RequireAuth } from '@/features/auth/guards'
import { LoginPage } from '@/features/auth/LoginPage'
import { RegisterPage } from '@/features/auth/RegisterPage'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { vi } from '@/lib/i18n/vi'
import { AppShell } from './layout/AppShell'

export const router = createBrowserRouter([
  {
    element: <PublicOnly />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        path: '/',
        element: <AppShell />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: 'transactions', element: <PlaceholderPage title={vi.nav.transactions} /> },
          { path: 'reports', element: <PlaceholderPage title={vi.nav.reports} /> },
          { path: 'goals', element: <PlaceholderPage title={vi.nav.goals} /> },
          { path: 'settings', element: <PlaceholderPage title={vi.nav.settings} /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
