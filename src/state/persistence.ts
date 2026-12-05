import { clearBootSnapshot } from '../features/appearance/appearance'
import { assetClearAll, assetDelete, assetKeys } from '../lib/idb'
import { onExternalChange, storageClear, storageGet, storageSet } from '../lib/storage'
import { sanitizeSettings, useSettings } from './settings'
import { sanitizeShortcuts, seedShortcuts, useShortcuts } from './shortcuts'
import { findWallpaper, sanitizeWallpapers, useWallpapers } from './wallpapers'

/*
 * Bridges the Zustand stores and chrome.storage.local:
 * restores state before first render, writes changes back (debounced), and applies
 * changes made in other open tabs.
 */

const KEYS = ['settings', 'shortcuts', 'wallpapers'] as const
type Key = (typeof KEYS)[number]

const read: Record<Key, () => unknown> = {
  settings: () => useSettings.getState().settings,
  shortcuts: () => useShortcuts.getState().shortcuts,
  wallpapers: () => useWallpapers.getState().user,
}

const apply: Record<Key, (value: unknown) => void> = {
  settings: (value) => useSettings.getState().replace(sanitizeSettings(value)),
  shortcuts: (value) => useShortcuts.setState({ shortcuts: sanitizeShortcuts(value) }),
  wallpapers: (value) => useWallpapers.setState({ user: sanitizeWallpapers(value) }),
}

const lastSynced: Partial<Record<Key, string>> = {}
const pending = new Set<Key>()
let timer: number | undefined
let disabled = false

function flush() {
  window.clearTimeout(timer)
  timer = undefined
  if (disabled || !pending.size) return
  const items: Record<string, unknown> = {}
  for (const key of pending) {
    const value = read[key]()
    const json = JSON.stringify(value)
    if (json === lastSynced[key]) continue
    lastSynced[key] = json
    items[key] = value
  }
  pending.clear()
  if (Object.keys(items).length) void storageSet(items)
}

function schedule(key: Key) {
  pending.add(key)
  window.clearTimeout(timer)
  timer = window.setTimeout(flush, 250)
}

export async function hydrate(): Promise<void> {
  const stored = await storageGet([...KEYS])
  const firstRun = stored.shortcuts === undefined

  apply.settings(stored.settings)
  apply.wallpapers(stored.wallpapers)
  useShortcuts.setState({ shortcuts: firstRun ? seedShortcuts() : sanitizeShortcuts(stored.shortcuts) })

  const { settings, update } = useSettings.getState()
  if (!findWallpaper(settings.wallpaper.activeId)) update('wallpaper', { activeId: 'dusk' })

  for (const key of KEYS) lastSynced[key] = JSON.stringify(stored[key])
  if (firstRun) schedule('shortcuts')

  useSettings.subscribe((s, prev) => s.settings !== prev.settings && schedule('settings'))
  useShortcuts.subscribe((s, prev) => s.shortcuts !== prev.shortcuts && schedule('shortcuts'))
  useWallpapers.subscribe((s, prev) => s.user !== prev.user && schedule('wallpapers'))

  onExternalChange((changes) => {
    for (const key of KEYS) {
      if (!(key in changes)) continue
      const json = JSON.stringify(changes[key])
      if (json === lastSynced[key] || json === JSON.stringify(read[key]())) continue
      lastSynced[key] = json
      apply[key](changes[key])
    }
  })

  addEventListener('pagehide', flush)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush())
}

/** Writes immediately, e.g. before a reload after import or reset. */
export function flushNow(): void {
  for (const key of KEYS) pending.add(key)
  flush()
}

/** Deletes stored images nothing refers to any more (cancelled uploads, removed items). */
export async function collectGarbage(): Promise<void> {
  const icons = new Set(useShortcuts.getState().shortcuts.flatMap((s) => (s.icon?.kind === 'custom' ? [s.icon.assetId] : [])))
  const wallpapers = new Set(useWallpapers.getState().user.map((w) => w.id))
  for (const [store, keep] of [['icons', icons], ['wallpapers', wallpapers], ['thumbs', wallpapers]] as const) {
    for (const key of await assetKeys(store)) if (!keep.has(key)) await assetDelete(store, key)
  }
}

export async function eraseEverything(): Promise<void> {
  disabled = true
  window.clearTimeout(timer)
  await Promise.all([storageClear(), assetClearAll()])
  clearBootSnapshot()
  location.reload()
}
