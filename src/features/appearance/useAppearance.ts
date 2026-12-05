import { useLayoutEffect, useSyncExternalStore } from 'react'
import { useSettings } from '../../state/settings'
import { BUNDLED_WALLPAPERS, findWallpaper, useWallpapers } from '../../state/wallpapers'
import { applyAppearance, computeAppearance } from './appearance'

const darkQuery = matchMedia('(prefers-color-scheme: dark)')
const subscribeDark = (cb: () => void) => {
  darkQuery.addEventListener('change', cb)
  return () => darkQuery.removeEventListener('change', cb)
}

/** Keeps the root CSS variables and theme classes in sync with settings, wallpaper and system theme. */
export function useAppearance(): void {
  const settings = useSettings((s) => s.settings)
  const user = useWallpapers((s) => s.user)
  const systemDark = useSyncExternalStore(subscribeDark, () => darkQuery.matches)
  const wallpaper = findWallpaper(settings.wallpaper.activeId, user) ?? BUNDLED_WALLPAPERS[0]!

  useLayoutEffect(() => {
    applyAppearance(computeAppearance(settings, wallpaper, systemDark))
  }, [settings, wallpaper, systemDark])
}
