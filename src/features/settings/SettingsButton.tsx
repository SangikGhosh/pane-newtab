import { SlidersHorizontal } from 'lucide-react'
import { useRef } from 'react'
import { useLiquidGlass } from '../../lib/liquidGlass'
import { useSettings } from '../../state/settings'
import { useUI } from '../../state/ui'
import { loadSettingsPanel } from './lazy'

export function SettingsButton() {
  const open = useUI((s) => s.settingsOpen)
  const quiet = useSettings((s) => s.settings.clock.simple)
  const ref = useRef<HTMLButtonElement>(null)
  useLiquidGlass(ref, { press: true })
  return (
    <button
      ref={ref}
      type="button"
      data-settings-toggle
      aria-label="Settings"
      aria-expanded={open}
      className={`corner-button material glass-clear fixed right-4 bottom-4 z-30${quiet ? ' is-quiet' : ''}`}
      onPointerEnter={loadSettingsPanel}
      onFocus={loadSettingsPanel}
      onClick={() => (open ? useUI.getState().closeSettings() : useUI.getState().openSettings())}
    >
      <SlidersHorizontal size={16} strokeWidth={1.9} aria-hidden />
    </button>
  )
}
