import { createBrowserRouter } from 'react-router-dom'
import { NotFoundPage } from '@/components/common/NotFoundPage'
import { PublicOnly, RequireAuth } from '@/features/auth/guards'
import { LoginPage } from '@/features/auth/LoginPage'
import { RegisterPage } from '@/features/auth/RegisterPage'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { TransactionsPage } from '@/features/transactions/TransactionsPage'
import { AppShell } from './layout/AppShell'

/** Trang phụ tải lười — Recharts chỉ cần ở Báo cáo, không nên nằm trong bundle đầu. */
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
          { path: 'transactions', element: <TransactionsPage /> },
          {
            path: 'budgets',
            lazy: async () => ({ Component: (await import('@/features/budgets/BudgetsPage')).BudgetsPage }),
          },
          {
            path: 'reports',
            lazy: async () => ({ Component: (await import('@/features/reports/ReportsPage')).ReportsPage }),
          },
          {
            path: 'goals',
            lazy: async () => ({ Component: (await import('@/features/goals/GoalsPage')).GoalsPage }),
          },
          {
            path: 'settings',
            lazy: async () => ({ Component: (await import('@/features/settings/SettingsPage')).SettingsPage }),
          },
          {
            path: 'settings/categories',
            lazy: async () => ({ Component: (await import('@/features/categories/CategoriesPage')).CategoriesPage }),
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
