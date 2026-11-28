import { and, eq, isNull, sql } from 'drizzle-orm'
import type { Db } from '../db.js'
import { refreshTokens } from '../schema.js'
import type { RefreshTokenRepo } from './types.js'

export function createRefreshTokenRepo(db: Db): RefreshTokenRepo {
  return {
    async insert(row) {
      await db.insert(refreshTokens).values(row)
    },

    async findByHash(tokenHash) {
      const [row] = await db
        .select()
        .from(refreshTokens)
        .where(eq(refreshTokens.tokenHash, tokenHash))
        .limit(1)
      return row ?? null
    },

    async rotate(oldId, next) {
      // CTE: chỉ chèn token mới nếu UPDATE thực sự thu hồi được token cũ (chưa bị thu hồi).
      const result = await db.execute(sql`
        with revoked as (
          update ${refreshTokens}
          set revoked_at = now()
          where id = ${oldId} and revoked_at is null
          returning user_id
        )
        insert into ${refreshTokens} (user_id, token_hash, expires_at)
        select user_id, ${next.tokenHash}, ${next.expiresAt.toISOString()}::timestamptz
        from revoked
        returning id
      `)
      return result.rows.length === 1
    },

    async revoke(tokenHash) {
      await db
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(and(eq(refreshTokens.tokenHash, tokenHash), isNull(refreshTokens.revokedAt)))
    },

    async revokeAllForUser(userId) {
      await db
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)))
    },
  }
}
