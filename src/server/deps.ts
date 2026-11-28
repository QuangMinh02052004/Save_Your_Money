import type { Context } from 'hono'
import type { BudgetAlert } from '../lib/schemas/budget.js'
import { getDb } from './db.js'
import { getEnv } from './env.js'
import { createBudgetRepo } from './repositories/budgets.js'
import { createCategoryRepo } from './repositories/categories.js'
import { createGoalRepo } from './repositories/goals.js'
import { createRefreshTokenRepo } from './repositories/refresh-tokens.js'
import { createReportRepo } from './repositories/reports.js'
import { createSettingsRepo } from './repositories/settings.js'
import { createTransactionRepo } from './repositories/transactions.js'
import type {
  BudgetRepo,
  CategoryRepo,
  GoalRepo,
  RefreshTokenRepo,
  ReportRepo,
  SettingsRepo,
  TransactionRepo,
  UserRepo,
} from './repositories/types.js'
import { createUserRepo } from './repositories/users.js'
import type { TokenSecrets } from './services/tokens.js'

export type Repos = {
  users: UserRepo
  refreshTokens: RefreshTokenRepo
  categories: CategoryRepo
  transactions: TransactionRepo
  settings: SettingsRepo
  reports: ReportRepo
  budgets: BudgetRepo
  goals: GoalRepo
}

export type Notifier = {
  budgetAlerts(c: Context<AppEnv>, alerts: BudgetAlert[]): Promise<void>
}

/** Lazy để route không chạm DB (health) và unit test không cần DATABASE_URL. */
export type AppDeps = {
  repos: () => Repos
  secrets: () => TokenSecrets
  /** Gửi push (P10). Không có = bỏ qua. */
  notify?: Notifier
}

let cachedRepos: Repos | undefined

export const defaultDeps: AppDeps = {
  repos: () => {
    if (!cachedRepos) {
      const db = getDb()
      cachedRepos = {
        users: createUserRepo(db),
        refreshTokens: createRefreshTokenRepo(db),
        categories: createCategoryRepo(db),
        transactions: createTransactionRepo(db),
        settings: createSettingsRepo(db),
        reports: createReportRepo(db),
        budgets: createBudgetRepo(db),
        goals: createGoalRepo(db),
      }
    }
    return cachedRepos
  },
  secrets: () => {
    const env = getEnv()
    return { accessSecret: env.JWT_SECRET, refreshSecret: env.JWT_REFRESH_SECRET }
  },
}

export type AppEnv = {
  Variables: {
    deps: AppDeps
    userId: string
  }
}
