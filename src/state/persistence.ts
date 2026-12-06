import { clearBootSnapshot } from '../features/appearance/appearance'
import { forgetToken } from '../features/widgets/calendar/google'
import { isExtension } from '../lib/env'
import { assetClearAll, assetDelete, assetKeys } from '../lib/idb'
import { onExternalChange, storageClear, storageGet, storageSet } from '../lib/storage'
import { ADD_ID, SEARCH_ID, sanitizeLayout, useLayout } from './layout'
import { migrateToBoard } from './migrate'
import { sanitizeSettings, useSettings } from './settings'
import { sanitizeShortcuts, seedShortcuts, useShortcuts } from './shortcuts'
import { findWallpaper, sanitizeWallpapers, useWallpapers } from './wallpapers'
import { sanitizeWidgets, useWidgets } from './widgets'

/*
 * Bridges the Zustand stores and chrome.storage.local:
 * restores state before first render, writes changes back (debounced), and applies
 * changes made in other open tabs.
 */

const KEYS = ['settings', 'shortcuts', 'wallpapers', 'widgets', 'layout'] as const
type Key = (typeof KEYS)[number]

/** Ids a layout entry may refer to; anything else is left over from a removed item. */
const boardIds = () =>
  new Set([
    SEARCH_ID,
    ADD_ID,
    ...useShortcuts.getState().shortcuts.map((s) => s.id),
    ...useWidgets.getState().widgets.map((w) => w.id),
  ])

const read: Record<Key, () => unknown> = {
  settings: () => useSettings.getState().settings,
  shortcuts: () => useShortcuts.getState().shortcuts,
  wallpapers: () => useWallpapers.getState().user,
  widgets: () => useWidgets.getState().widgets,
  layout: () => useLayout.getState().positions,
}

const apply: Record<Key, (value: unknown) => void> = {
  settings: (value) => useSettings.getState().replace(sanitizeSettings(value)),
  shortcuts: (value) => useShortcuts.setState({ shortcuts: sanitizeShortcuts(value) }),
  wallpapers: (value) => useWallpapers.setState({ user: sanitizeWallpapers(value) }),
  widgets: (value) => useWidgets.setState({ widgets: sanitizeWidgets(value, useSettings.getState().settings) }),
  // Positions of ids this tab doesn't know are kept: they may belong to an item another tab is adding or can still restore.
  layout: (value) => useLayout.setState({ positions: sanitizeLayout(value) }),
}

const lastSynced: Partial<Record<Key, string>> = {}
const pending = new Set<Key>()
let timer: number | undefined
let disabled = false
/** True while a change from another tab is applied, so it isn't written back. */
let applying = false

/** chrome.storage hands objects back with their keys sorted, so values are compared in that form. */
const serialize = (value: unknown) =>
  JSON.stringify(value, (_, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v,
  )

function flush() {
  window.clearTimeout(timer)
  timer = undefined
  if (disabled || !pending.size) return
  const items: Record<string, unknown> = {}
  // In KEYS order, so the board's items are written before the layout that places them.
  for (const key of KEYS) {
    if (!pending.has(key)) continue
    const value = read[key]()
    const json = serialize(value)
    if (json === lastSynced[key]) continue
    lastSynced[key] = json
    items[key] = value
  }
  pending.clear()
  if (Object.keys(items).length) void storageSet(items)
}

function schedule(key: Key) {
  if (applying) return
  pending.add(key)
  window.clearTimeout(timer)
  timer = window.setTimeout(flush, 250)
}

function receive(changes: Record<string, unknown>) {
  for (const key of KEYS) {
    if (!(key in changes)) continue
    const json = serialize(changes[key])
    // The same value as last written or received, e.g. this tab's own write echoed back.
    if (json === lastSynced[key]) continue
    lastSynced[key] = json
    if (json === serialize(read[key]())) continue
    applying = true
    apply[key](changes[key])
    applying = false
  }
}

export async function hydrate(): Promise<void> {
  // Listen before reading, so a write another tab makes while this one starts isn't missed.
  let early: Record<string, unknown> | null = {}
  onExternalChange((changes) => (early ? Object.assign(early, changes) : receive(changes)))
  const stored = { ...(await storageGet([...KEYS])), ...early }
  early = null
  const firstRun = stored.shortcuts === undefined

  apply.settings(stored.settings)
  apply.wallpapers(stored.wallpapers)
  useShortcuts.setState({ shortcuts: firstRun ? seedShortcuts() : sanitizeShortcuts(stored.shortcuts) })

  const { settings, update } = useSettings.getState()
  if (!findWallpaper(settings.wallpaper.activeId)) update('wallpaper', { activeId: 'dusk' })

  const migrate = stored.layout === undefined
  if (migrate) {
    const { widgets, positions } = migrateToBoard(stored.settings, useShortcuts.getState().shortcuts, settings)
    useWidgets.setState({ widgets })
    useLayout.setState({ positions })
  } else {
    apply.widgets(stored.widgets)
    apply.layout(stored.layout)
  }

  for (const key of KEYS) lastSynced[key] = serialize(stored[key])
  if (firstRun) schedule('shortcuts')
  // Writes the board and the settings without the old grid and clock keys; unchanged values are skipped.
  if (migrate) KEYS.forEach(schedule)
  else schedule('layout')

  useSettings.subscribe((s, prev) => s.settings !== prev.settings && schedule('settings'))
  useShortcuts.subscribe((s, prev) => s.shortcuts !== prev.shortcuts && schedule('shortcuts'))
  useWallpapers.subscribe((s, prev) => s.user !== prev.user && schedule('wallpapers'))
  useWidgets.subscribe((s, prev) => s.widgets !== prev.widgets && schedule('widgets'))
  useLayout.subscribe((s, prev) => s.positions !== prev.positions && schedule('layout'))

  addEventListener('pagehide', flush)
  // Write before another window can open a new tab that would read the old values.
  addEventListener('blur', flush)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush())
}

/** Writes immediately, e.g. before a reload after import or reset. */
export function flushNow(): void {
  for (const key of KEYS) pending.add(key)
  flush()
}

/** Deletes stored images and positions nothing refers to any more (cancelled uploads, removed items). */
export async function collectGarbage(): Promise<void> {
  // Another open tab may hold images it hasn't saved yet: an icon in the editor, a removal that can still be undone.
  if (isExtension && (await chrome.runtime.getContexts({ contextTypes: [chrome.runtime.ContextType.TAB] })).length > 1) return
  const ids = boardIds()
  const { positions } = useLayout.getState()
  if (Object.keys(positions).some((id) => !ids.has(id))) useLayout.setState({ positions: sanitizeLayout(positions, ids) })
  const icons = new Set(useShortcuts.getState().shortcuts.flatMap((s) => (s.icon?.kind === 'custom' ? [s.icon.assetId] : [])))
  const wallpapers = new Set(useWallpapers.getState().user.map((w) => w.id))
  for (const [store, keep] of [['icons', icons], ['wallpapers', wallpapers], ['thumbs', wallpapers]] as const) {
    for (const key of await assetKeys(store)) if (!keep.has(key)) await assetDelete(store, key)
  }
}

export async function eraseEverything(): Promise<void> {
  disabled = true
  window.clearTimeout(timer)
  await Promise.all([storageClear(), assetClearAll(), forgetToken()])
  clearBootSnapshot()
  location.reload()
}
