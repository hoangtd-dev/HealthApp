import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { App } from './App'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode><HashRouter><App /></HashRouter></StrictMode>,
)
// Xin trình duyệt đừng tự xóa dữ liệu khi thiếu dung lượng.
void navigator.storage?.persist?.()
