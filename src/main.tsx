import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/readex-pro/full.css'
import './index.css'
import App from './App.tsx'
import ar from './content/ar'
import en from './content/en'

const content = document.documentElement.lang === 'en' ? en : ar

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App t={content} />
  </StrictMode>,
)
