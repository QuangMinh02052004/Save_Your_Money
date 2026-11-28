import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { useAuth } from '@/features/auth/store'
import { initNative } from '@/lib/native'
import { initTheme } from '@/lib/theme'
import { App } from './App'
import { router } from './router'
import '@/index.css'

initTheme()
void useAuth.getState().bootstrap()
void initNative(() => void router.navigate(-1))

const root = document.getElementById('root')
if (!root) throw new Error('Không tìm thấy #root')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
