import type { Context } from 'hono'
import type { BudgetAlert } from '../lib/schemas/budget.js'
import { getDb } from './db.js'
import { getEnv } from './env.js'
import { createAttachmentRepo } from './repositories/attachments.js'
import { createBudgetRepo } from './repositories/budgets.js'
import { createCategoryRepo } from './repositories/categories.js'
import { createGoalRepo } from './repositories/goals.js'
import { createPushSubscriptionRepo } from './repositories/push-subscriptions.js'
import { createRefreshTokenRepo } from './repositories/refresh-tokens.js'
import { createReportRepo } from './repositories/reports.js'
import { createSettingsRepo } from './repositories/settings.js'
import { createTransactionRepo } from './repositories/transactions.js'
import type {
  AttachmentRepo,
  BudgetRepo,
  CategoryRepo,
  GoalRepo,
  PushSubscriptionRepo,
  RefreshTokenRepo,
  ReportRepo,
  SettingsRepo,
  TransactionRepo,
  UserRepo,
} from './repositories/types.js'
import { createUserRepo } from './repositories/users.js'
import { createFcmClient, fcmConfigFromEnv, type PushMessage } from './services/fcm.js'
import { createPushNotifier } from './services/notifier.js'
import type { TokenSecrets } from './services/tokens.js'
import { createWebPushClient, vapidConfigFromEnv } from './services/webpush.js'

export type Repos = {
  users: UserRepo
  refreshTokens: RefreshTokenRepo
  categories: CategoryRepo
  transactions: TransactionRepo
  settings: SettingsRepo
  reports: ReportRepo
  budgets: BudgetRepo
  goals: GoalRepo
  attachments: AttachmentRepo
  pushSubscriptions: PushSubscriptionRepo
}

/** no-token = user chưa có thiết bị nào nhận thông báo */
export type PushOutcome = 'ok' | 'no-token' | 'invalid-token' | 'error'

export type Notifier = {
  /** Khoá VAPID công khai cho trình duyệt đăng ký; null = Web Push chưa cấu hình */
  webPublicKey: string | null
  budgetAlerts(c: Context<AppEnv>, alerts: BudgetAlert[]): Promise<void>
  send(c: Context<AppEnv>, msg: PushMessage): Promise<PushOutcome>
  /** webOnly: bỏ qua Android (Android tự nhắc bằng local notification) */
  sendToUser(repos: Repos, userId: string, msg: PushMessage, opts?: { webOnly?: boolean }): Promise<PushOutcome>
}

/** Lazy để route không chạm DB (health) và unit test không cần DATABASE_URL. */
export type AppDeps = {
  repos: () => Repos
  secrets: () => TokenSecrets
  /** Gửi push (FCM và/hoặc Web Push). null khi chưa cấu hình FCM_* lẫn VAPID_* → bỏ qua. */
  notifier: () => Notifier | null
  /** Khoá bảo vệ /api/cron/*; null = chưa cấu hình → cron bị tắt */
  cronSecret: () => string | null
}

let cachedRepos: Repos | undefined
let cachedNotifier: Notifier | null | undefined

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
        attachments: createAttachmentRepo(db),
        pushSubscriptions: createPushSubscriptionRepo(db),
      }
    }
    return cachedRepos
  },
  secrets: () => {
    const env = getEnv()
    return { accessSecret: env.JWT_SECRET, refreshSecret: env.JWT_REFRESH_SECRET }
  },
  notifier: () => {
    if (cachedNotifier === undefined) {
      const env = getEnv()
      const fcm = fcmConfigFromEnv(env)
      const vapid = vapidConfigFromEnv(env)
      cachedNotifier =
        fcm || vapid
          ? createPushNotifier({
              fcm: fcm ? createFcmClient(fcm) : null,
              web: vapid ? createWebPushClient(vapid) : null,
            })
          : null
    }
    return cachedNotifier
  },
  cronSecret: () => getEnv().CRON_SECRET ?? null,
}

export type AppEnv = {
  Variables: {
    deps: AppDeps
    userId: string
  }
}
