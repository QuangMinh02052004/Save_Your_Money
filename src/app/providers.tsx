import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { Toaster } from 'sonner'
import { revokeAttachmentUrlsOnRemoval } from '@/features/attachments/api'
import { onLogout } from '@/features/auth/store'
import { ApiClientError } from '@/lib/api-client'
import { useTheme } from '@/lib/theme'

function makeQueryClient() {
  const qc = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          // Không retry lỗi 4xx (trừ 408/429)
          if (error instanceof ApiClientError && error.status >= 400 && error.status < 500) {
            return error.status === 408 || error.status === 429 ? failureCount < 2 : false
          }
          return failureCount < 2
        },
      },
    },
  })
  revokeAttachmentUrlsOnRemoval(qc)
  return qc
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(makeQueryClient)
  const theme = useTheme((s) => s.preference)

  // Đăng xuất → xoá toàn bộ cache để user sau không thấy dữ liệu user trước.
  useEffect(() => {
    const off = onLogout(() => queryClient.clear())
    return () => {
      off()
    }
  }, [queryClient])

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster
        theme={theme}
        position="top-center"
        richColors
        closeButton
        // iPhone mở từ màn hình chính: đẩy thông báo xuống dưới Dynamic Island
        mobileOffset={{ top: 'calc(var(--safe-area-inset-top, env(safe-area-inset-top)) + 12px)' }}
      />
    </QueryClientProvider>
  )
}
