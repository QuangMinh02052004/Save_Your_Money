import { and, asc, eq, sql } from 'drizzle-orm'
import type { AttachmentMeta } from '../../lib/schemas/attachment.js'
import type { Db } from '../db.js'
import { attachments } from '../schema.js'
import type { AttachmentRepo } from './types.js'

const meta = {
  id: attachments.id,
  transactionId: attachments.transactionId,
  mime: attachments.mime,
  byteSize: attachments.byteSize,
  width: attachments.width,
  height: attachments.height,
  createdAt: attachments.createdAt,
}

type Row = Omit<AttachmentMeta, 'createdAt' | 'mime'> & { mime: string; createdAt: Date }
const toMeta = (r: Row): AttachmentMeta => ({
  ...r,
  mime: r.mime as AttachmentMeta['mime'],
  createdAt: r.createdAt.toISOString(),
})

export function createAttachmentRepo(db: Db): AttachmentRepo {
  return {
    async listByTransaction(userId, transactionId) {
      const rows = await db
        .select(meta)
        .from(attachments)
        .where(and(eq(attachments.userId, userId), eq(attachments.transactionId, transactionId)))
        .orderBy(asc(attachments.createdAt), asc(attachments.id))
      return rows.map(toMeta)
    },

    async countByTransaction(userId, transactionId) {
      const [row] = await db
        .select({ n: sql<number>`count(*)::int` })
        .from(attachments)
        .where(and(eq(attachments.userId, userId), eq(attachments.transactionId, transactionId)))
      return Number(row?.n ?? 0)
    },

    async create(userId, transactionId, input) {
      const [row] = await db
        .insert(attachments)
        .values({ ...input, userId, transactionId })
        .returning(meta)
      return toMeta(row!)
    },

    async getData(userId, id) {
      const [row] = await db
        .select({ mime: attachments.mime, data: attachments.data })
        .from(attachments)
        .where(and(eq(attachments.userId, userId), eq(attachments.id, id)))
        .limit(1)
      return row ?? null
    },

    async remove(userId, id) {
      const rows = await db
        .delete(attachments)
        .where(and(eq(attachments.userId, userId), eq(attachments.id, id)))
        .returning({ id: attachments.id })
      return rows.length > 0
    },
  }
}
