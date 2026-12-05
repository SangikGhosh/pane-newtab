import { Suspense, useEffect, useState, type MouseEvent } from 'react'
import { MotionProvider } from './design/MotionProvider'
import { SimpleClock } from './features/clock/BigClock'
import { useAppearance } from './features/appearance/useAppearance'
import { NowPlaying } from './features/media/NowPlaying'
import { SearchBar } from './features/search/SearchBar'
import { SettingsButton } from './features/settings/SettingsButton'
import { SettingsPanel, ShortcutEditor } from './features/settings/lazy'
import { backgroundMenu, menuPoint } from './features/shortcuts/actions'
import { ShortcutGrid } from './features/shortcuts/ShortcutGrid'
import { WallpaperDropZone } from './features/wallpaper/DropZone'
import { Wallpaper } from './features/wallpaper/Wallpaper'
import { useSettings } from './state/settings'
import { useUI } from './state/ui'
import { ContextMenu } from './ui/ContextMenu'
import { ToastHost } from './ui/Toast'

/** Mounts a lazy surface the first time it is needed, then keeps it for exit animations. */
function useOnceTrue(value: boolean): boolean {
  const [seen, setSeen] = useState(value)
  useEffect(() => {
    if (value) setSeen(true)
  }, [value])
  return seen || value
}

export function App() {
  useAppearance()
  const settingsNeeded = useOnceTrue(useUI((s) => s.settingsOpen))
  const editorNeeded = useOnceTrue(useUI((s) => s.editor !== null))
  const simple = useSettings((s) => s.settings.clock.simple)

  const onContextMenu = (event: MouseEvent) => {
    // Shift + right-click keeps the browser's own menu.
    if (event.shiftKey || (event.target as Element).closest('input, textarea, a, button')) return
    event.preventDefault()
    useUI.getState().openMenu({ ...menuPoint(event), entries: backgroundMenu() })
  }

  return (
    <MotionProvider>
      <Wallpaper />
      <main className="fixed inset-0 flex items-center justify-center overflow-hidden px-6" onContextMenu={onContextMenu}>
        <h1 className="sr-only">New Tab</h1>
        {simple ? (
          <SimpleClock />
        ) : (
          <div className="flex max-h-full flex-col items-center gap-11" style={{ translate: '0 var(--offset-y)' }}>
            <SearchBar />
            <ShortcutGrid />
          </div>
        )}
      </main>
      <NowPlaying />
      <SettingsButton />
      <Suspense>
        {settingsNeeded && <SettingsPanel />}
        {editorNeeded && <ShortcutEditor />}
      </Suspense>
      <ContextMenu />
      <ToastHost />
      <WallpaperDropZone />
    </MotionProvider>
  )
}
