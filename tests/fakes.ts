import { randomUUID } from 'node:crypto'
import { DEFAULT_CATEGORIES, type Category } from '../src/lib/schemas/category'
import type { AppDeps, Repos } from '../src/server/deps'
import type { Settings } from '../src/lib/schemas/settings'
import type { Transaction } from '../src/lib/schemas/transaction'
import type { BudgetAlertState } from '../src/lib/schemas/budget'
import type { Goal, GoalDeposit } from '../src/lib/schemas/goal'
import type { AttachmentMeta } from '../src/lib/schemas/attachment'
import type {
  AttachmentRepo,
  BudgetRepo,
  CategoryRepo,
  GoalRepo,
  PushSubscriptionInput,
  PushSubscriptionRepo,
  RefreshTokenRepo,
  RefreshTokenRow,
  ReportRepo,
  SettingsRepo,
  TransactionRepo,
  UserRepo,
  UserRow,
} from '../src/server/repositories/types'

export const TEST_SECRETS = {
  accessSecret: 'test-access-secret-0123456789-abcdefghijklmnop',
  refreshSecret: 'test-refresh-secret-0123456789-abcdefghijklmnop',
}

export function fakeUserRepo(store: { users: UserRow[]; categories: (Category & { userId: string })[] }): UserRepo {
  return {
    wipeData: async (userId) => {
      const s = store as FakeStore
      s.transactions = s.transactions.filter((t) => t.userId !== userId)
      s.budgets = s.budgets.filter((b) => b.userId !== userId)
      s.goals = s.goals.filter((g) => g.userId !== userId)
      s.categories = s.categories.filter((c) => c.userId !== userId)
      for (const c of DEFAULT_CATEGORIES) s.categories.push({ ...c, id: randomUUID(), userId, isDefault: true })
    },
    findByEmail: async (email) => store.users.find((u) => u.email === email) ?? null,
    findById: async (id) => store.users.find((u) => u.id === id) ?? null,
    createWithDefaults: async (input) => {
      const user: UserRow = { id: randomUUID(), createdAt: new Date(), ...input }
      store.users.push(user)
      for (const c of DEFAULT_CATEGORIES) {
        store.categories.push({ ...c, id: randomUUID(), userId: user.id, isDefault: true })
      }
      return user
    },
  }
}

export function fakeRefreshTokenRepo(rows: RefreshTokenRow[]): RefreshTokenRepo {
  return {
    insert: async (row) => {
      rows.push({ id: randomUUID(), revokedAt: null, ...row })
    },
    findByHash: async (hash) => rows.find((r) => r.tokenHash === hash) ?? null,
    rotate: async (oldId, next) => {
      const old = rows.find((r) => r.id === oldId)
      if (!old || old.revokedAt) return false
      old.revokedAt = new Date()
      rows.push({ id: randomUUID(), revokedAt: null, ...next })
      return true
    },
    revoke: async (hash) => {
      const r = rows.find((x) => x.tokenHash === hash && !x.revokedAt)
      if (r) r.revokedAt = new Date()
    },
    revokeAllForUser: async (userId) => {
      for (const r of rows) if (r.userId === userId && !r.revokedAt) r.revokedAt = new Date()
    },
  }
}

export function fakeCategoryRepo(store: { categories: (Category & { userId: string })[] }): CategoryRepo {
  const strip = ({ userId: _u, ...c }: Category & { userId: string }): Category => c
  const mine = (userId: string) => store.categories.filter((c) => c.userId === userId)
  return {
    list: async (userId) => mine(userId).map(strip),
    findById: async (userId, id) => {
      const c = mine(userId).find((x) => x.id === id)
      return c ? strip(c) : null
    },
    findFallback: async (userId, type) => {
      const c = mine(userId).find((x) => x.type === type && x.isFallback)
      return c ? strip(c) : null
    },
    existsByName: async (userId, type, name, excludeId) =>
      mine(userId).some(
        (c) => c.type === type && c.name.toLowerCase() === name.toLowerCase() && c.id !== excludeId,
      ),
    create: async (userId, input) => {
      const c = { ...input, id: randomUUID(), userId, isDefault: false, isFallback: false }
      store.categories.push(c)
      return strip(c)
    },
    update: async (userId, id, input) => {
      const c = mine(userId).find((x) => x.id === id)
      if (!c) return null
      Object.assign(c, input)
      return strip(c)
    },
    removeAndReassign: async (userId, id) => {
      store.categories = store.categories.filter((c) => !(c.userId === userId && c.id === id))
    },
  }
}

export function fakeTransactionRepo(store: {
  transactions: (Transaction & { userId: string })[]
  attachments?: FakeAttachment[]
}): TransactionRepo {
  const strip = ({ userId: _u, ...t }: Transaction & { userId: string }): Transaction => ({
    ...t,
    attachmentCount: (store.attachments ?? []).filter((a) => a.transactionId === t.id).length,
  })
  const mine = (userId: string) => store.transactions.filter((t) => t.userId === userId)
  return {
    list: async (userId, f, page) => {
      const items = mine(userId)
        .filter((t) => (!f.type || t.type === f.type) && (!f.categoryId || t.categoryId === f.categoryId))
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
        .slice(0, page.limit)
        .map(strip)
      return { items, nextCursor: null }
    },
    findById: async (userId, id) => {
      const t = mine(userId).find((x) => x.id === id)
      return t ? strip(t) : null
    },
    create: async (userId, data) => {
      const now = new Date().toISOString()
      const t = {
        ...data,
        id: randomUUID(),
        userId,
        createdAt: now,
        occurredAt: new Date(data.occurredAt).toISOString(),
        attachmentCount: 0,
      }
      store.transactions.push(t)
      return strip(t)
    },
    update: async (userId, id, data) => {
      const t = mine(userId).find((x) => x.id === id)
      if (!t) return null
      Object.assign(t, data)
      return strip(t)
    },
    remove: async (userId, id) => {
      const before = store.transactions.length
      store.transactions = store.transactions.filter((t) => !(t.userId === userId && t.id === id))
      // ON DELETE CASCADE
      if (store.attachments) {
        const keep = store.attachments.filter((a) => a.transactionId !== id)
        store.attachments.splice(0, store.attachments.length, ...keep)
      }
      return store.transactions.length < before
    },
    exportAll: async (userId) => mine(userId).map(strip),
  }
}

const localParts = (d: Date, tz: string) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  )
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) }
}

/**
 * store: để claimDueReminders biết user có thiết bị Web Push và hôm nay đã ghi giao dịch chưa.
 * clock: giờ "hiện tại" cho claimDueReminders.
 */
export function fakeSettingsRepo(
  store?: { transactions: (Transaction & { userId: string })[]; pushSubscriptions: FakePushSub[] },
  clock: () => Date = () => new Date(),
): SettingsRepo {
  type Row = Settings & {
    fcmToken: string | null
    openingCash: number | null
    openingPocket: number | null
    remindedOn: string | null
  }
  const map = new Map<string, Row>()
  const get = (userId: string) => {
    if (!map.has(userId)) {
      map.set(userId, {
        timezone: 'Asia/Ho_Chi_Minh',
        notifyTime: '21:00',
        currency: 'VND',
        currencyDisplay: 'symbol',
        theme: 'system',
        hasPushToken: false,
        openingBalance: null,
        openingCash: null,
        openingPocket: null,
        fcmToken: null,
        remindedOn: null,
      })
    }
    return map.get(userId)!
  }
  const pub = ({ fcmToken: _f, openingCash: _c, openingPocket: _p, remindedOn: _r, ...s }: Row): Settings => s
  return {
    get: async (userId) => pub(get(userId)),
    getTimezone: async (userId) => get(userId).timezone,
    getPushTarget: async (userId) => ({ fcmToken: get(userId).fcmToken }),
    claimDueReminders: async (windowMinutes) => {
      const now = clock()
      const claimed: string[] = []
      for (const [userId, row] of map) {
        if (!row.notifyTime) continue
        const local = localParts(now, row.timezone)
        const [h, m] = row.notifyTime.split(':').map(Number) as [number, number]
        const late = local.minutes - (h * 60 + m)
        if (late < 0 || late > windowMinutes || row.remindedOn === local.date) continue
        if (!store?.pushSubscriptions.some((p) => p.userId === userId)) continue
        const loggedToday = store.transactions.some(
          (t) => t.userId === userId && localParts(new Date(t.occurredAt), row.timezone).date === local.date,
        )
        if (loggedToday) continue
        row.remindedOn = local.date
        claimed.push(userId)
      }
      return claimed
    },
    getOpenings: async (userId) => ({
      balance: get(userId).openingBalance,
      cash: get(userId).openingCash,
      pocket: get(userId).openingPocket,
    }),
    setOpenings: async (userId, value) => {
      const s = get(userId)
      if ('balance' in value) s.openingBalance = value.balance ?? null
      if ('cash' in value) s.openingCash = value.cash ?? null
      if ('pocket' in value) s.openingPocket = value.pocket ?? null
      return pub(s)
    },
    update: async (userId, data) => {
      const s = get(userId)
      Object.assign(s, data)
      if ('fcmToken' in data) s.hasPushToken = Boolean(data.fcmToken)
      return pub(s)
    },
  }
}

export type FakeAttachment = AttachmentMeta & { userId: string; data: string }

export type FakePushSub = PushSubscriptionInput & { userId: string }

export function fakePushSubscriptionRepo(store: { pushSubscriptions: FakePushSub[] }): PushSubscriptionRepo {
  const drop = (pred: (p: FakePushSub) => boolean) => {
    const keep = store.pushSubscriptions.filter((p) => !pred(p))
    store.pushSubscriptions.splice(0, store.pushSubscriptions.length, ...keep)
  }
  return {
    upsert: async (userId, sub) => {
      drop((p) => p.endpoint === sub.endpoint)
      store.pushSubscriptions.push({ ...sub, userId })
    },
    remove: async (userId, endpoint) => drop((p) => p.userId === userId && p.endpoint === endpoint),
    removeByEndpoint: async (endpoint) => drop((p) => p.endpoint === endpoint),
    listForUser: async (userId) =>
      store.pushSubscriptions
        .filter((p) => p.userId === userId)
        .map(({ endpoint, p256dh, auth }) => ({ endpoint, p256dh, auth })),
    countForUser: async (userId) => store.pushSubscriptions.filter((p) => p.userId === userId).length,
  }
}

export function fakeAttachmentRepo(store: { attachments: FakeAttachment[] }): AttachmentRepo {
  const strip = ({ userId: _u, data: _d, ...m }: FakeAttachment): AttachmentMeta => m
  const mine = (userId: string) => store.attachments.filter((a) => a.userId === userId)
  return {
    listByTransaction: async (userId, txId) => mine(userId).filter((a) => a.transactionId === txId).map(strip),
    countByTransaction: async (userId, txId) => mine(userId).filter((a) => a.transactionId === txId).length,
    create: async (userId, transactionId, input) => {
      const a = { ...input, id: randomUUID(), userId, transactionId, createdAt: new Date().toISOString() }
      store.attachments.push(a)
      return strip(a)
    },
    getData: async (userId, id) => {
      const a = mine(userId).find((x) => x.id === id)
      return a ? { mime: a.mime, data: a.data } : null
    },
    remove: async (userId, id) => {
      const i = store.attachments.findIndex((a) => a.userId === userId && a.id === id)
      if (i < 0) return false
      store.attachments.splice(i, 1)
      return true
    },
  }
}

/** Chỉ balanceTotals; ngày tính theo múi giờ truyền vào. */
export function fakeReportRepo(store: { transactions: (Transaction & { userId: string })[] }): ReportRepo {
  const dayIn = (iso: string, tz: string) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso))
  const notImpl = () => Promise.reject(new Error('not implemented in fake'))
  return {
    totals: notImpl,
    byCategory: notImpl,
    trend: notImpl,
    balanceTotals: async (userId, month, tz) => {
      const mine = store.transactions.filter((t) => t.userId === userId)
      const signed = (t: Transaction) => (t.type === 'income' ? t.amount : -t.amount)
      const days = new Map<string, { day: string; income: number; expense: number }>()
      let netAll = 0
      let netCash = 0
      let netPocket = 0
      let netBeforeMonth = 0
      for (const t of mine) {
        const day = dayIn(t.occurredAt, tz)
        netAll += signed(t)
        if (t.paymentMethod === 'cash') netCash += signed(t)
        if (t.paymentMethod === 'pocket') netPocket += signed(t)
        if (day < `${month}-01`) netBeforeMonth += signed(t)
        if (!day.startsWith(month)) continue
        const d = days.get(day) ?? { day, income: 0, expense: 0 }
        d[t.type] += t.amount
        days.set(day, d)
      }
      return { netAll, netCash, netPocket, netBeforeMonth, days: [...days.values()] }
    },
  }
}

type FakeBudget = BudgetAlertState & { userId: string }

/** Ngân sách in-memory; spent tính từ store.transactions (bỏ qua múi giờ — đủ cho test). */
export function fakeBudgetRepo(store: { budgets: FakeBudget[]; transactions: (Transaction & { userId: string })[] }): BudgetRepo {
  const spentOf = (b: FakeBudget) =>
    store.transactions
      .filter((t) => t.userId === b.userId && t.type === 'expense' && t.occurredAt.slice(0, 7) === b.month)
      .filter((t) => !b.categoryId || t.categoryId === b.categoryId)
      .reduce((s, t) => s + t.amount, 0)
  const mine = (userId: string) => store.budgets.filter((b) => b.userId === userId)
  return {
    listWithUsage: async (userId, month) =>
      mine(userId)
        .filter((b) => b.month === month)
        .map(({ userId: _u, ...b }) => ({ ...b, spent: spentOf({ ...b, userId }) })),
    findById: async (userId, id) => mine(userId).find((b) => b.id === id) ?? null,
    create: async (userId, input) => {
      if (mine(userId).some((b) => b.month === input.month && b.categoryId === input.categoryId)) return null
      const id = randomUUID()
      store.budgets.push({ ...input, id, userId, spent: 0, alerted80At: null, alerted100At: null })
      return id
    },
    updateLimit: async (userId, id, limitAmount) => {
      const b = mine(userId).find((x) => x.id === id)
      if (b) b.limitAmount = limitAmount
      return Boolean(b)
    },
    remove: async (userId, id) => {
      const before = store.budgets.length
      store.budgets = store.budgets.filter((b) => !(b.userId === userId && b.id === id))
      return store.budgets.length < before
    },
    copyMonth: async (userId, from, to) => {
      let n = 0
      for (const b of mine(userId).filter((x) => x.month === from)) {
        if (mine(userId).some((x) => x.month === to && x.categoryId === b.categoryId)) continue
        store.budgets.push({ ...b, id: randomUUID(), month: to, alerted80At: null, alerted100At: null })
        n++
      }
      return n
    },
    setAlertFlags: async (userId, updates) => {
      for (const u of updates) {
        const b = mine(userId).find((x) => x.id === u.id)
        if (b) Object.assign(b, { alerted80At: u.alerted80At, alerted100At: u.alerted100At })
      }
    },
  }
}

type FakeGoal = Goal & { userId: string; deposits: GoalDeposit[] }

export function fakeGoalRepo(store: { goals: FakeGoal[] }): GoalRepo {
  const mine = (userId: string) => store.goals.filter((g) => g.userId === userId)
  const pub = ({ userId: _u, deposits, ...g }: FakeGoal): Goal => ({
    ...g,
    recentDeposit90d: deposits.reduce((s, d) => s + d.amount, 0),
    firstDepositAt: deposits.at(-1)?.depositedAt ?? null,
  })
  return {
    list: async (userId) => mine(userId).map(pub),
    findById: async (userId, id) => {
      const g = mine(userId).find((x) => x.id === id)
      return g ? pub(g) : null
    },
    create: async (userId, input) => {
      const g: FakeGoal = {
        ...input,
        id: randomUUID(),
        userId,
        savedAmount: 0,
        createdAt: new Date().toISOString(),
        recentDeposit90d: 0,
        firstDepositAt: null,
        deposits: [],
      }
      store.goals.push(g)
      return pub(g)
    },
    update: async (userId, id, input) => {
      const g = mine(userId).find((x) => x.id === id)
      if (!g) return null
      Object.assign(g, input)
      return pub(g)
    },
    remove: async (userId, id) => {
      const before = store.goals.length
      store.goals = store.goals.filter((g) => !(g.userId === userId && g.id === id))
      return store.goals.length < before
    },
    listDeposits: async (userId, goalId) => mine(userId).find((g) => g.id === goalId)?.deposits ?? [],
    addDeposit: async (userId, goalId, input) => {
      const g = mine(userId).find((x) => x.id === goalId)!
      const d: GoalDeposit = {
        id: randomUUID(),
        goalId,
        amount: input.amount,
        note: input.note ?? null,
        depositedAt: input.depositedAt ?? new Date().toISOString(),
      }
      g.deposits.unshift(d)
      g.savedAmount += input.amount
      return d
    },
    removeDeposit: async (userId, goalId, depositId) => {
      const g = mine(userId).find((x) => x.id === goalId)
      const d = g?.deposits.find((x) => x.id === depositId)
      if (!g || !d) return false
      g.deposits = g.deposits.filter((x) => x.id !== depositId)
      g.savedAmount = Math.max(0, g.savedAmount - d.amount)
      return true
    },
  }
}

export function makeFakeStore() {
  return {
    users: [] as UserRow[],
    categories: [] as (Category & { userId: string })[],
    refreshTokens: [] as RefreshTokenRow[],
    transactions: [] as (Transaction & { userId: string })[],
    budgets: [] as FakeBudget[],
    goals: [] as FakeGoal[],
    attachments: [] as FakeAttachment[],
    pushSubscriptions: [] as FakePushSub[],
  }
}

export type FakeStore = ReturnType<typeof makeFakeStore>

/** Repos đầy đủ cho route test. Các repo chưa fake sẽ ném lỗi nếu bị gọi. */
export function fakeDeps(store: FakeStore, extra: Partial<Repos> = {}): Partial<AppDeps> {
  const repos = {
    users: fakeUserRepo(store),
    refreshTokens: fakeRefreshTokenRepo(store.refreshTokens),
    categories: fakeCategoryRepo(store),
    transactions: fakeTransactionRepo(store),
    settings: fakeSettingsRepo(store),
    reports: fakeReportRepo(store),
    attachments: fakeAttachmentRepo(store),
    budgets: fakeBudgetRepo(store),
    goals: fakeGoalRepo(store),
    pushSubscriptions: fakePushSubscriptionRepo(store),
    ...extra,
  } as Repos
  return { repos: () => repos, secrets: () => TEST_SECRETS, notifier: () => null, cronSecret: () => null }
}
