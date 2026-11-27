import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Toaster } from 'sonner'
import { ApiClientError } from '@/lib/api-client'
import { useTheme } from '@/lib/theme'

function makeQueryClient() {
  return new QueryClient({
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
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(makeQueryClient)
  const theme = useTheme((s) => s.preference)
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster theme={theme} position="top-center" richColors closeButton />
    </QueryClientProvider>
  )
}
