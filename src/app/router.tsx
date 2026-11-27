import { createBrowserRouter } from 'react-router-dom'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { PlaceholderPage } from '@/components/common/PlaceholderPage'
import { NotFoundPage } from '@/components/common/NotFoundPage'
import { vi } from '@/lib/i18n/vi'
import { AppShell } from './layout/AppShell'

export const router = createBrowserRouter([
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
])
