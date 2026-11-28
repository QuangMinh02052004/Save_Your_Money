import { createBrowserRouter } from 'react-router-dom'
import { NotFoundPage } from '@/components/common/NotFoundPage'
import { PlaceholderPage } from '@/components/common/PlaceholderPage'
import { PublicOnly, RequireAuth } from '@/features/auth/guards'
import { LoginPage } from '@/features/auth/LoginPage'
import { RegisterPage } from '@/features/auth/RegisterPage'
import { BudgetsPage } from '@/features/budgets/BudgetsPage'
import { CategoriesPage } from '@/features/categories/CategoriesPage'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { GoalsPage } from '@/features/goals/GoalsPage'
import { ReportsPage } from '@/features/reports/ReportsPage'
import { TransactionsPage } from '@/features/transactions/TransactionsPage'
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
          { path: 'transactions', element: <TransactionsPage /> },
          { path: 'budgets', element: <BudgetsPage /> },
          { path: 'reports', element: <ReportsPage /> },
          { path: 'goals', element: <GoalsPage /> },
          { path: 'settings', element: <PlaceholderPage title={vi.nav.settings} /> },
          { path: 'settings/categories', element: <CategoriesPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
