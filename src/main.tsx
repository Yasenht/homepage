import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/cairo/wght.css'
import './index.css'
import App from './App.tsx'
import ar from './content/ar'
import en from './content/en'

const content = document.documentElement.lang === 'en' ? en : ar
const root = createRoot(document.getElementById('root')!)
const plain = () =>
  root.render(
    <StrictMode>
      <App t={content} />
    </StrictMode>,
  )

// Without a server the page is entirely static, and nothing of the dashboard is part of the build.
if (import.meta.env.VITE_API_URL)
  import('./cms/LiveHome').then(
    ({ default: LiveHome }) =>
      root.render(
        <StrictMode>
          <LiveHome t={content} />
        </StrictMode>,
      ),
    plain,
  )
else plain()
