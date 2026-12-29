import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'material-symbols/outlined.css'
import './index.css'
import App from './App.tsx'
import { readTextSize } from './utils/textSize'
import { readPreference } from './utils/preferences'

// Apply display preferences before the first render.
document.documentElement.dataset.textSize = readTextSize()
if (readPreference('darkMode') === 'true') {
  document.documentElement.classList.add('dark')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
