import { Suspense, useEffect, useState, type MouseEvent } from 'react'
import { Board } from './features/board/Board'
import { MotionProvider } from './design/MotionProvider'
import { SimpleClock } from './features/clock/BigClock'
import { useAppearance } from './features/appearance/useAppearance'
import { NowPlaying } from './features/media/NowPlaying'
import { SettingsButton } from './features/settings/SettingsButton'
import { SettingsPanel, ShortcutEditor } from './features/settings/lazy'
import { backgroundMenu, menuPoint } from './features/shortcuts/actions'
import { GalleryDialog } from './features/widgets/Gallery'
import { WidgetOptions } from './features/widgets/WidgetOptions'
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
    useUI.getState().openMenu({ ...menuPoint(event), entries: backgroundMenu({ x: event.clientX, y: event.clientY }) })
  }

  return (
    <MotionProvider>
      <Wallpaper />
      <main className="fixed inset-0 flex items-center justify-center overflow-hidden px-6" onContextMenu={onContextMenu}>
        <h1 className="sr-only">New Tab</h1>
        {simple ? <SimpleClock /> : <Board />}
      </main>
      <NowPlaying />
      <SettingsButton />
      <Suspense>
        {settingsNeeded && <SettingsPanel />}
        {editorNeeded && <ShortcutEditor />}
      </Suspense>
      <WidgetOptions />
      <GalleryDialog />
      <ContextMenu />
      <ToastHost />
      <WallpaperDropZone />
    </MotionProvider>
  )
}
