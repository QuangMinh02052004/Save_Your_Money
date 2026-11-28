import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { useAuth } from '@/features/auth/store'
import { initTheme } from '@/lib/theme'
import { App } from './App'
import '@/index.css'

initTheme()
void useAuth.getState().bootstrap()

const root = document.getElementById('root')
if (!root) throw new Error('Không tìm thấy #root')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
