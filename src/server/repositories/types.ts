import type { AlertFlagUpdate, BudgetAlertState, BudgetCreateInput } from '../../lib/schemas/budget.js'
import type { Category, CategoryCreateInput, CategoryUpdateInput } from '../../lib/schemas/category.js'
import type { z } from 'zod'
import type { Paginated, TxType } from '../../lib/schemas/common.js'
import type {
  depositCreateSchema,
  Goal,
  goalCreateSchema,
  GoalDeposit,
  GoalUpdateInput,
} from '../../lib/schemas/goal.js'
import type { AttachmentMeta, AttachmentMime } from '../../lib/schemas/attachment.js'
import type { DayTotals } from '../../lib/schemas/balance.js'
import type { CategoryTotal, Granularity, MonthTotals, TrendPoint } from '../../lib/schemas/report.js'
import type { Settings, SettingsUpdate } from '../../lib/schemas/settings.js'
import type {
  PaymentMethod,
  Transaction,
  TransactionData,
  TransactionUpdate,
} from '../../lib/schemas/transaction.js'

export type TransactionFilters = {
  timezone: string
  month?: string | undefined
  from?: string | undefined
  to?: string | undefined
  type?: TxType | undefined
  categoryId?: string | undefined
  paymentMethod?: PaymentMethod | undefined
  q?: string | undefined
}

export interface TransactionRepo {
  list(userId: string, filters: TransactionFilters, page: { cursor?: string | undefined; limit: number }): Promise<Paginated<Transaction>>
  findById(userId: string, id: string): Promise<Transaction | null>
  create(userId: string, data: TransactionData): Promise<Transaction>
  update(userId: string, id: string, data: TransactionUpdate): Promise<Transaction | null>
  remove(userId: string, id: string): Promise<boolean>
  exportAll(userId: string): Promise<Transaction[]>
}

export interface AttachmentRepo {
  listByTransaction(userId: string, transactionId: string): Promise<AttachmentMeta[]>
  countByTransaction(userId: string, transactionId: string): Promise<number>
  create(
    userId: string,
    transactionId: string,
    input: { mime: AttachmentMime; data: string; byteSize: number; width: number; height: number },
  ): Promise<AttachmentMeta>
  getData(userId: string, id: string): Promise<{ mime: string; data: string } | null>
  remove(userId: string, id: string): Promise<boolean>
}

export interface BudgetRepo {
  listWithUsage(userId: string, month: string, tz: string): Promise<BudgetAlertState[]>
  findById(userId: string, id: string): Promise<{ id: string; month: string; categoryId: string | null } | null>
  /** null nếu đã có ngân sách cho (danh mục, tháng) */
  create(userId: string, input: BudgetCreateInput): Promise<string | null>
  updateLimit(userId: string, id: string, limitAmount: number): Promise<boolean>
  remove(userId: string, id: string): Promise<boolean>
  copyMonth(userId: string, from: string, to: string): Promise<number>
  setAlertFlags(userId: string, updates: AlertFlagUpdate[]): Promise<void>
}

export interface GoalRepo {
  list(userId: string): Promise<Goal[]>
  findById(userId: string, id: string): Promise<Goal | null>
  create(userId: string, input: z.output<typeof goalCreateSchema>): Promise<Goal>
  update(userId: string, id: string, input: GoalUpdateInput): Promise<Goal | null>
  remove(userId: string, id: string): Promise<boolean>
  listDeposits(userId: string, goalId: string): Promise<GoalDeposit[]>
  addDeposit(userId: string, goalId: string, input: z.output<typeof depositCreateSchema>): Promise<GoalDeposit>
  removeDeposit(userId: string, goalId: string, depositId: string): Promise<boolean>
}

export interface ReportRepo {
  totals(userId: string, month: string, tz: string): Promise<MonthTotals & { count: number }>
  byCategory(userId: string, month: string, tz: string, type: TxType): Promise<CategoryTotal[]>
  trend(userId: string, month: string, tz: string, granularity: Granularity): Promise<TrendPoint[]>
  /**
   * Thu − chi toàn thời gian (tổng, riêng tiền trong bóp và trong túi), thu − chi trước tháng,
   * và tổng thu/chi từng ngày trong tháng (theo múi giờ user).
   */
  balanceTotals(
    userId: string,
    month: string,
    tz: string,
  ): Promise<{ netAll: number; netCash: number; netPocket: number; netBeforeMonth: number; days: DayTotals[] }>
}

export type Openings = { balance: number | null; cash: number | null; pocket: number | null }

export interface SettingsRepo {
  get(userId: string): Promise<Settings>
  getTimezone(userId: string): Promise<string>
  getPushTarget(userId: string): Promise<{ fcmToken: string | null }>
  /**
   * Đánh dấu "đã nhắc hôm nay" cho mọi user đã tới giờ nhắc (trễ tối đa windowMinutes),
   * có thiết bị nhận Web Push và hôm nay chưa ghi giao dịch nào. Trả về userId được đánh dấu.
   * Một câu UPDATE nên chạy song song cũng không gửi trùng.
   */
  claimDueReminders(windowMinutes: number): Promise<string[]>
  /** balance = tổng ban đầu, cash / pocket = tiền trong bóp / túi ban đầu (null = chưa nhập) */
  getOpenings(userId: string): Promise<Openings>
  setOpenings(userId: string, value: Partial<Openings>): Promise<Settings>
  update(userId: string, data: SettingsUpdate): Promise<Settings>
}

export type PushSubscriptionInput = { endpoint: string; p256dh: string; auth: string; userAgent: string | null }

export interface PushSubscriptionRepo {
  upsert(userId: string, sub: PushSubscriptionInput): Promise<void>
  remove(userId: string, endpoint: string): Promise<void>
  /** Push service báo subscription đã chết (404/410) */
  removeByEndpoint(endpoint: string): Promise<void>
  listForUser(userId: string): Promise<{ endpoint: string; p256dh: string; auth: string }[]>
  countForUser(userId: string): Promise<number>
}

export type UserRow = {
  id: string
  email: string
  name: string
  passwordHash: string
  createdAt: Date
}

export type RefreshTokenRow = {
  id: string
  userId: string
  tokenHash: string
  expiresAt: Date
  revokedAt: Date | null
}

export interface UserRepo {
  findByEmail(email: string): Promise<UserRow | null>
  findById(id: string): Promise<UserRow | null>
  /** Tạo user + seed danh mục mặc định + settings trong 1 transaction. */
  createWithDefaults(input: { email: string; name: string; passwordHash: string }): Promise<UserRow>
  /** Xoá giao dịch, ngân sách, mục tiêu, danh mục; seed lại danh mục mặc định. Nguyên tử. */
  wipeData(userId: string): Promise<void>
}

export interface RefreshTokenRepo {
  insert(row: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void>
  findByHash(tokenHash: string): Promise<RefreshTokenRow | null>
  /**
   * Thu hồi token cũ + lưu token mới nguyên tử. Trả về false nếu token cũ đã bị thu hồi
   * trước đó (request song song / token bị dùng lại).
   */
  rotate(
    oldId: string,
    next: { userId: string; tokenHash: string; expiresAt: Date },
  ): Promise<boolean>
  revoke(tokenHash: string): Promise<void>
  revokeAllForUser(userId: string): Promise<void>
}

export interface CategoryRepo {
  list(userId: string): Promise<Category[]>
  findById(userId: string, id: string): Promise<Category | null>
  create(userId: string, input: CategoryCreateInput): Promise<Category>
  update(userId: string, id: string, input: CategoryUpdateInput): Promise<Category | null>
  /** Chuyển giao dịch sang danh mục fallback cùng loại rồi xoá. */
  removeAndReassign(userId: string, id: string, fallbackId: string): Promise<void>
  findFallback(userId: string, type: Category['type']): Promise<Category | null>
  existsByName(userId: string, type: Category['type'], name: string, excludeId?: string): Promise<boolean>
}
