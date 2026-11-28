import { z } from 'zod'
import { amountSchema, dateOnlySchema, dateTimeSchema, optionalNote } from './common.js'

export const GOAL_EMOJIS = ['🎯', '💻', '📱', '🏍️', '🚗', '🏠', '✈️', '🏔️', '🏖️', '💍', '🎓', '👶', '🛟', '💰', '🎁', '🩺'] as const

export const goalCreateSchema = z.object({
  name: z.string().trim().min(1, 'Vui lòng nhập tên mục tiêu').max(60, 'Tên tối đa 60 ký tự'),
  targetAmount: amountSchema,
  deadline: dateOnlySchema.nullable(),
  emoji: z.string().trim().min(1).max(16).default('🎯'),
})
export type GoalCreateInput = z.input<typeof goalCreateSchema>

export const goalUpdateSchema = goalCreateSchema.partial()
export type GoalUpdateInput = z.output<typeof goalUpdateSchema>

export const depositCreateSchema = z.object({
  amount: amountSchema,
  note: optionalNote,
  depositedAt: dateTimeSchema.optional(),
})
export type DepositCreateInput = z.input<typeof depositCreateSchema>

export type Goal = {
  id: string
  name: string
  emoji: string
  targetAmount: number
  savedAmount: number
  deadline: string | null
  createdAt: string
  /** Tổng nạp 90 ngày gần nhất — dùng để dự báo */
  recentDeposit90d: number
  firstDepositAt: string | null
}

export type GoalDeposit = {
  id: string
  goalId: string
  amount: number
  note: string | null
  depositedAt: string
}

export type GoalForecast = {
  percent: number
  remaining: number
  completed: boolean
  /** VND/ngày theo tốc độ nạp gần đây */
  dailyRate: number
  /** 'YYYY-MM-DD' dự kiến đạt; null khi chưa có tốc độ */
  eta: string | null
  /** null khi không có deadline */
  onTrack: boolean | null
  daysLeft: number | null
  /** Cần nạp mỗi tháng để kịp deadline; null khi không có deadline/đã xong/quá hạn */
  requiredPerMonth: number | null
  overdue: boolean
}

const DAY = 86_400_000
const toYmd = (d: Date) => d.toISOString().slice(0, 10)
const startOfUtcDay = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())

/**
 * Dự báo: tốc độ = tổng nạp 90 ngày gần nhất / số ngày quan sát (tối thiểu 30, tối đa 90)
 * — tối thiểu 30 ngày để 1 lần nạp lớn hôm qua không tạo ra dự báo ảo.
 */
export function forecastGoal(
  g: Pick<Goal, 'targetAmount' | 'savedAmount' | 'deadline' | 'recentDeposit90d' | 'firstDepositAt'>,
  now = new Date(),
): GoalForecast {
  const remaining = Math.max(0, g.targetAmount - g.savedAmount)
  const percent = g.targetAmount > 0 ? Math.min(1, g.savedAmount / g.targetAmount) : 0
  const completed = remaining === 0

  const today = startOfUtcDay(now)
  const observed = g.firstDepositAt ? Math.floor((today - startOfUtcDay(new Date(g.firstDepositAt))) / DAY) + 1 : 0
  const window = Math.min(90, Math.max(30, observed))
  const dailyRate = g.firstDepositAt && g.recentDeposit90d > 0 ? g.recentDeposit90d / window : 0

  const eta = completed
    ? toYmd(new Date(today))
    : dailyRate > 0
      ? toYmd(new Date(today + Math.ceil(remaining / dailyRate) * DAY))
      : null

  const deadlineMs = g.deadline ? Date.parse(`${g.deadline}T00:00:00Z`) : null
  const daysLeft = deadlineMs === null ? null : Math.round((deadlineMs - today) / DAY)
  const overdue = !completed && daysLeft !== null && daysLeft < 0
  const onTrack = g.deadline === null ? null : completed ? true : eta !== null && eta <= g.deadline

  const requiredPerMonth =
    daysLeft !== null && !completed && daysLeft > 0
      ? Math.ceil(remaining / Math.max(1, daysLeft / 30.44) / 1000) * 1000
      : null

  return { percent, remaining, completed, dailyRate, eta, onTrack, daysLeft, requiredPerMonth, overdue }
}
