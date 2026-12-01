import { useQuery, type QueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { LocalImage } from '@/lib/image/process'
import type { AttachmentMeta } from '@/lib/schemas/attachment'

export const attachmentKeys = {
  list: (txId: string) => ['attachments', txId] as const,
  file: (id: string) => ['attachment-file', id] as const,
}

export function useAttachments(txId: string | null) {
  return useQuery({
    queryKey: attachmentKeys.list(txId ?? ''),
    queryFn: () =>
      api.get<{ items: AttachmentMeta[] }>(`/transactions/${txId}/attachments`).then((r) => r.items),
    enabled: Boolean(txId),
  })
}

/** Ảnh cần token → tải bằng fetch rồi tạo object URL (thẻ <img> không gửi được header). */
export function useAttachmentUrl(id: string) {
  return useQuery({
    queryKey: attachmentKeys.file(id),
    queryFn: async () => {
      const res = await api.get<Response>(`/attachments/${id}`, { raw: true })
      return URL.createObjectURL(await res.blob())
    },
    staleTime: Infinity,
    gcTime: 10 * 60_000,
  })
}

/** Giải phóng object URL khi cache ảnh bị dọn (gọi 1 lần lúc tạo QueryClient). */
export function revokeAttachmentUrlsOnRemoval(qc: QueryClient) {
  return qc.getQueryCache().subscribe((event) => {
    if (event.type !== 'removed' || event.query.queryKey[0] !== 'attachment-file') return
    const url = event.query.state.data
    if (typeof url === 'string') URL.revokeObjectURL(url)
  })
}

/** Sau khi lưu giao dịch: tải ảnh mới lên, xoá ảnh bị bỏ. Trả về số ảnh lỗi. */
export async function syncAttachments(
  txId: string,
  added: LocalImage[],
  removed: string[],
  onProgress?: (done: number, total: number) => void,
): Promise<number> {
  let failed = 0
  const total = added.length + removed.length
  let done = 0
  for (const id of removed) {
    try {
      await api.delete<void>(`/attachments/${id}`)
    } catch {
      failed++
    }
    onProgress?.(++done, total)
  }
  for (const img of added) {
    try {
      await api.post(`/transactions/${txId}/attachments`, {
        mime: img.mime,
        data: img.data,
        width: img.width,
        height: img.height,
      })
    } catch {
      failed++
    }
    onProgress?.(++done, total)
  }
  return failed
}
