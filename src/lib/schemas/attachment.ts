import { z } from 'zod'

export const ATTACHMENT_MIMES = ['image/jpeg', 'image/png', 'image/webp'] as const
export type AttachmentMime = (typeof ATTACHMENT_MIMES)[number]

/** Ảnh đã nén ở client thường 150–400 KB; chặn trên 1,5 MB (giới hạn body Vercel 4,5 MB). */
export const MAX_ATTACHMENT_BYTES = 1_500_000
export const MAX_ATTACHMENTS_PER_TX = 6

const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/

export const attachmentUploadSchema = z.object({
  mime: z.enum(ATTACHMENT_MIMES, { error: 'Chỉ nhận ảnh JPEG, PNG hoặc WebP' }),
  data: z
    .string()
    .min(8, 'Ảnh không hợp lệ')
    .max(Math.ceil(MAX_ATTACHMENT_BYTES / 3) * 4, 'Ảnh quá lớn (tối đa 1,5 MB)')
    .regex(BASE64_RE, 'Ảnh không hợp lệ'),
  width: z.number().int().min(1).max(10_000),
  height: z.number().int().min(1).max(10_000),
})
export type AttachmentUpload = z.infer<typeof attachmentUploadSchema>

export type AttachmentMeta = {
  id: string
  transactionId: string
  mime: AttachmentMime
  byteSize: number
  width: number
  height: number
  createdAt: string
}

/** Xác định định dạng ảnh theo magic bytes — không tin `mime` client gửi lên. */
export function sniffImageMime(bytes: Uint8Array): AttachmentMime | null {
  const at = (i: number) => bytes[i] ?? -1
  if (at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) return 'image/jpeg'
  if (at(0) === 0x89 && at(1) === 0x50 && at(2) === 0x4e && at(3) === 0x47) return 'image/png'
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to))
  if (bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp'
  return null
}
