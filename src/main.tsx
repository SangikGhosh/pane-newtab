import '@fontsource-variable/inter'
import './styles/index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { loadSettingsPanel, loadShortcutEditor } from './features/settings/lazy'
import { collectGarbage, hydrate } from './state/persistence'

await hydrate()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Warm the secondary surfaces once the page is idle so they open instantly.
requestIdleCallback(() => {
  void loadSettingsPanel()
  void loadShortcutEditor()
  void collectGarbage()
}, { timeout: 3000 })
