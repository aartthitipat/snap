import '@fontsource/ibm-plex-sans-thai/thai-400.css'
import '@fontsource/ibm-plex-sans-thai/thai-500.css'
import '@fontsource/ibm-plex-sans-thai/thai-600.css'
import '@fontsource/ibm-plex-sans-thai/latin-400.css'
import '@fontsource/ibm-plex-sans-thai/latin-600.css'
import '@fontsource/anuphan/thai-600.css'
import '@fontsource/anuphan/thai-700.css'
import '@fontsource/anuphan/latin-600.css'
import '@fontsource/anuphan/latin-700.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/motion.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { applyPreferences, loadPreferences } from './lib/preferences'

applyPreferences(loadPreferences())

const rootElement = document.getElementById('root')

if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
