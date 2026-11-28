import { isNative } from '@/lib/platform'

/**
 * Lưu file văn bản cho người dùng:
 * - Web: tải xuống qua <a download>.
 * - Android: webview không tải Blob được → ghi vào cache bằng Filesystem rồi mở bảng Chia sẻ
 *   (lưu vào Drive, gửi Zalo/Gmail…).
 */
export async function saveTextFile(filename: string, content: string, mime = 'text/csv') {
  if (isNative()) {
    const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([
      import('@capacitor/filesystem'),
      import('@capacitor/share'),
    ])
    const { uri } = await Filesystem.writeFile({
      path: filename,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    })
    await Share.share({ title: filename, files: [uri] })
    return
  }

  const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Lấy filename từ header Content-Disposition */
export function filenameFromDisposition(header: string | null, fallback: string): string {
  const m = header && /filename="?([^";]+)"?/i.exec(header)
  return m?.[1] ?? fallback
}
