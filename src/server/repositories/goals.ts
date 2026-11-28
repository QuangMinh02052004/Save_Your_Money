import { and, desc, eq, sql } from 'drizzle-orm'
import type { Goal, GoalDeposit } from '../../lib/schemas/goal.js'
import type { Db } from '../db.js'
import { goalDeposits, goals } from '../schema.js'
import type { GoalRepo } from './types.js'

const recent90 = sql<string>`coalesce((
  select sum(d.amount) from goal_deposits d
  where d.goal_id = ${goals.id} and d.deposited_at >= now() - interval '90 days'
), 0)`
const firstDeposit = sql<string | null>`(select min(d.deposited_at) from goal_deposits d where d.goal_id = ${goals.id})`

const goalColumns = {
  id: goals.id,
  name: goals.name,
  emoji: goals.emoji,
  targetAmount: goals.targetAmount,
  savedAmount: goals.savedAmount,
  deadline: goals.deadline,
  createdAt: goals.createdAt,
  recentDeposit90d: recent90,
  firstDepositAt: firstDeposit,
}

type GoalRow = Omit<Goal, 'createdAt' | 'recentDeposit90d' | 'firstDepositAt'> & {
  createdAt: Date
  recentDeposit90d: string
  firstDepositAt: string | Date | null
}

const toGoal = (r: GoalRow): Goal => ({
  ...r,
  targetAmount: Number(r.targetAmount),
  savedAmount: Number(r.savedAmount),
  createdAt: r.createdAt.toISOString(),
  recentDeposit90d: Number(r.recentDeposit90d),
  firstDepositAt: r.firstDepositAt ? new Date(r.firstDepositAt).toISOString() : null,
})

const toDeposit = (r: { id: string; goalId: string; amount: number; note: string | null; depositedAt: Date }): GoalDeposit => ({
  ...r,
  amount: Number(r.amount),
  depositedAt: r.depositedAt.toISOString(),
})

export function createGoalRepo(db: Db): GoalRepo {
  const findById = async (userId: string, id: string) => {
    const [row] = await db
      .select(goalColumns)
      .from(goals)
      .where(and(eq(goals.userId, userId), eq(goals.id, id)))
      .limit(1)
    return row ? toGoal(row as GoalRow) : null
  }

  return {
    async list(userId) {
      const rows = await db.select(goalColumns).from(goals).where(eq(goals.userId, userId)).orderBy(goals.createdAt)
      return rows.map((r) => toGoal(r as GoalRow))
    },

    findById,

    async create(userId, input) {
      const [row] = await db.insert(goals).values({ ...input, userId }).returning({ id: goals.id })
      return (await findById(userId, row!.id))!
    },

    async update(userId, id, input) {
      if (Object.keys(input).length > 0) {
        await db.update(goals).set(input).where(and(eq(goals.userId, userId), eq(goals.id, id)))
      }
      return findById(userId, id)
    },

    async remove(userId, id) {
      const rows = await db
        .delete(goals)
        .where(and(eq(goals.userId, userId), eq(goals.id, id)))
        .returning({ id: goals.id })
      return rows.length > 0
    },

    async listDeposits(userId, goalId) {
      const rows = await db
        .select({
          id: goalDeposits.id,
          goalId: goalDeposits.goalId,
          amount: goalDeposits.amount,
          note: goalDeposits.note,
          depositedAt: goalDeposits.depositedAt,
        })
        .from(goalDeposits)
        .where(and(eq(goalDeposits.userId, userId), eq(goalDeposits.goalId, goalId)))
        .orderBy(desc(goalDeposits.depositedAt))
        .limit(200)
      return rows.map(toDeposit)
    },

    async addDeposit(userId, goalId, input) {
      // ghi lịch sử + cộng saved_amount trong cùng 1 transaction
      const [inserted] = await db.batch([
        db
          .insert(goalDeposits)
          .values({
            userId,
            goalId,
            amount: input.amount,
            note: input.note ?? null,
            ...(input.depositedAt ? { depositedAt: new Date(input.depositedAt) } : {}),
          })
          .returning({
            id: goalDeposits.id,
            goalId: goalDeposits.goalId,
            amount: goalDeposits.amount,
            note: goalDeposits.note,
            depositedAt: goalDeposits.depositedAt,
          }),
        db
          .update(goals)
          .set({ savedAmount: sql`${goals.savedAmount} + ${input.amount}` })
          .where(and(eq(goals.userId, userId), eq(goals.id, goalId))),
      ])
      return toDeposit(inserted[0]!)
    },

    async removeDeposit(userId, goalId, depositId) {
      const [dep] = await db
        .select({ amount: goalDeposits.amount })
        .from(goalDeposits)
        .where(and(eq(goalDeposits.userId, userId), eq(goalDeposits.goalId, goalId), eq(goalDeposits.id, depositId)))
        .limit(1)
      if (!dep) return false
      await db.batch([
        db.delete(goalDeposits).where(and(eq(goalDeposits.userId, userId), eq(goalDeposits.id, depositId))),
        db
          .update(goals)
          .set({ savedAmount: sql`greatest(0, ${goals.savedAmount} - ${dep.amount})` })
          .where(and(eq(goals.userId, userId), eq(goals.id, goalId))),
      ])
      return true
    },
  }
}
