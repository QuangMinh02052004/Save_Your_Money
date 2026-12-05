import { sql } from 'drizzle-orm'
import {
  boolean,
  char,
  check,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  time,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core'

// NOTE: file này không được có import tương đối — drizzle-kit đọc trực tiếp.

export const txTypeEnum = pgEnum('tx_type', ['income', 'expense'])
export const paymentMethodEnum = pgEnum('payment_method', [
  'cash',
  /** tiền mặt để trong túi (cash = trong bóp) */
  'pocket',
  'bank_transfer',
  'card',
  'e_wallet',
  'other',
])
export const themeEnum = pgEnum('theme', ['light', 'dark', 'system'])
export const currencyDisplayEnum = pgEnum('currency_display', ['symbol', 'code', 'short'])

/** VND không có số lẻ; NUMERIC(15,0) < 2^53 nên an toàn khi map sang number. */
const money = (name: string) => numeric(name, { precision: 15, scale: 0, mode: 'number' })
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow()

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  name: text('name').notNull(),
  createdAt: createdAt(),
})

export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('refresh_tokens_user_idx').on(t.userId)],
)

export const categories = pgTable(
  'categories',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    type: txTypeEnum('type').notNull(),
    icon: text('icon').notNull(),
    color: text('color').notNull(),
    isDefault: boolean('is_default').notNull().default(false),
    /** Danh mục "Khác"/"Thu khác": không xoá được, nhận giao dịch khi xoá danh mục khác. */
    isFallback: boolean('is_fallback').notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    index('categories_user_idx').on(t.userId),
    unique('categories_user_type_name_uq').on(t.userId, t.type, t.name),
  ],
)

export const transactions = pgTable(
  'transactions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    amount: money('amount').notNull(),
    type: txTypeEnum('type').notNull(),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    note: text('note'),
    paymentMethod: paymentMethodEnum('payment_method').notNull().default('cash'),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index('transactions_user_occurred_idx').on(t.userId, t.occurredAt),
    index('transactions_user_category_idx').on(t.userId, t.categoryId),
    check('transactions_amount_positive', sql`${t.amount} > 0`),
  ],
)

/** Ảnh hoá đơn/chứng từ của giao dịch. Ảnh đã nén ở client (JPEG ≤ ~1600px), lưu base64. */
export const attachments = pgTable(
  'attachments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    transactionId: uuid('transaction_id')
      .notNull()
      .references(() => transactions.id, { onDelete: 'cascade' }),
    mime: text('mime').notNull(),
    data: text('data').notNull(),
    byteSize: integer('byte_size').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('attachments_transaction_idx').on(t.transactionId)],
)

export const budgets = pgTable(
  'budgets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** NULL = ngân sách tổng của tháng */
    categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'cascade' }),
    /** 'YYYY-MM' */
    month: char('month', { length: 7 }).notNull(),
    limitAmount: money('limit_amount').notNull(),
    alerted80At: timestamp('alerted_80_at', { withTimezone: true }),
    alerted100At: timestamp('alerted_100_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    unique('budgets_user_category_month_uq').on(t.userId, t.categoryId, t.month).nullsNotDistinct(),
    check('budgets_limit_positive', sql`${t.limitAmount} > 0`),
    check('budgets_month_format', sql`${t.month} ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'`),
  ],
)

export const goals = pgTable(
  'goals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    targetAmount: money('target_amount').notNull(),
    savedAmount: money('saved_amount').notNull().default(0),
    deadline: date('deadline', { mode: 'string' }),
    emoji: text('emoji').notNull().default('🎯'),
    createdAt: createdAt(),
  },
  (t) => [
    index('goals_user_idx').on(t.userId),
    check('goals_target_positive', sql`${t.targetAmount} > 0`),
  ],
)

export const goalDeposits = pgTable(
  'goal_deposits',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    goalId: uuid('goal_id')
      .notNull()
      .references(() => goals.id, { onDelete: 'cascade' }),
    amount: money('amount').notNull(),
    note: text('note'),
    depositedAt: timestamp('deposited_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('goal_deposits_goal_idx').on(t.goalId, t.depositedAt),
    check('goal_deposits_amount_positive', sql`${t.amount} > 0`),
  ],
)

export const settings = pgTable('settings', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  timezone: text('timezone').notNull().default('Asia/Ho_Chi_Minh'),
  /** NULL = tắt nhắc nhở */
  notifyTime: time('notify_time').default('21:00'),
  currency: text('currency').notNull().default('VND'),
  /** symbol: 1.000 ₫ · code: 1.000 VND · short: 1.000đ */
  currencyDisplay: currencyDisplayEnum('currency_display').notNull().default('symbol'),
  theme: themeEnum('theme').notNull().default('system'),
  fcmToken: text('fcm_token'),
  /** Số tiền có lúc bắt đầu dùng app. NULL = chưa nhập. Số tiền hiện có = ban đầu + thu − chi. */
  openingBalance: money('opening_balance'),
  /** Tiền trong bóp lúc bắt đầu. NULL = chưa tách ví. */
  openingCash: money('opening_cash'),
  /** Tiền trong túi lúc bắt đầu. NULL = 0. Tài khoản = tổng − bóp − túi. */
  openingPocket: money('opening_pocket'),
  /** Ngày (theo múi giờ user) đã gửi thông báo nhắc ghi chi tiêu — tránh gửi 2 lần/ngày */
  remindedOn: date('reminded_on', { mode: 'string' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

/**
 * Đăng ký Web Push của từng trình duyệt / iPhone (Thêm vào MH chính).
 * Một user có thể có nhiều thiết bị; một endpoint chỉ thuộc 1 user.
 */
export const pushSubscriptions = pgTable(
  'push_subscriptions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    endpoint: text('endpoint').notNull().unique(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    userAgent: text('user_agent'),
    createdAt: createdAt(),
  },
  (t) => [index('push_subscriptions_user_idx').on(t.userId)],
)
