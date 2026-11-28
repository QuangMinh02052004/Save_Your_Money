import { getDb } from './db.js'
import { getEnv } from './env.js'
import { createCategoryRepo } from './repositories/categories.js'
import { createRefreshTokenRepo } from './repositories/refresh-tokens.js'
import { createReportRepo } from './repositories/reports.js'
import { createSettingsRepo } from './repositories/settings.js'
import { createTransactionRepo } from './repositories/transactions.js'
import type {
  CategoryRepo,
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
}

/** Lazy để route không chạm DB (health) và unit test không cần DATABASE_URL. */
export type AppDeps = {
  repos: () => Repos
  secrets: () => TokenSecrets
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
