import type { Context } from 'hono'
import type { z } from 'zod'
import { ApiError } from './errors.js'

const fail = (error: z.ZodError) =>
  new ApiError(400, 'VALIDATION', error.issues[0]?.message ?? 'Dữ liệu không hợp lệ', error.issues)

/** Validate lại ở server bằng chính zod schema client đã dùng. */
export async function parseJson<S extends z.ZodType>(c: Context, schema: S): Promise<z.output<S>> {
  let body: unknown
  try {
    body = await c.req.json()
  } catch {
    throw new ApiError(400, 'INVALID_JSON', 'Body phải là JSON hợp lệ')
  }
  const result = schema.safeParse(body)
  if (!result.success) throw fail(result.error)
  return result.data
}

export function parseQuery<S extends z.ZodType>(c: Context, schema: S): z.output<S> {
  const result = schema.safeParse(c.req.query())
  if (!result.success) throw fail(result.error)
  return result.data
}

export function parseParam<S extends z.ZodType>(c: Context, name: string, schema: S): z.output<S> {
  const result = schema.safeParse(c.req.param(name))
  if (!result.success) throw new ApiError(404, 'NOT_FOUND', 'Không tìm thấy')
  return result.data
}
