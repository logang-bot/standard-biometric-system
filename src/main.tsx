import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/index.css'
import './index.css'
import App from './App.tsx'
import { readBackendInfo } from './lib/backend'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App backend={readBackendInfo()} />
  </StrictMode>,
)
