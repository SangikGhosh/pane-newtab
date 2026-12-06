import { assetGet, assetPut, type AssetStore } from '../../lib/idb'
import { DEFAULT_WALLPAPER_ID, sanitizeSettings, useSettings } from '../../state/settings'
import { ADD_ID, SEARCH_ID, sanitizeLayout, useLayout } from '../../state/layout'
import { migrateToBoard } from '../../state/migrate'
import { sanitizeShortcuts, useShortcuts } from '../../state/shortcuts'
import { findWallpaper, sanitizeWallpapers, useWallpapers } from '../../state/wallpapers'
import { sanitizeWidgets, useWidgets } from '../../state/widgets'

const FORMAT = 'pane-backup'
type Assets = Partial<Record<AssetStore, Record<string, string>>>

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

function dataUrlToBlob(url: string): Blob | null {
  const match = /^data:(image\/[\w.+-]+);base64,(.+)$/.exec(url)
  if (!match) return null
  const binary = atob(match[2]!)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: match[1] })
}

export async function exportBackup(includeImages: boolean): Promise<void> {
  const { settings } = useSettings.getState()
  const { shortcuts } = useShortcuts.getState()
  const { user } = useWallpapers.getState()
  const { widgets } = useWidgets.getState()
  const { positions: layout } = useLayout.getState()
  let assets: Assets | undefined

  if (includeImages) {
    assets = { wallpapers: {}, thumbs: {}, icons: {} }
    const wanted: [AssetStore, string][] = [
      ...user.flatMap((w): [AssetStore, string][] => [['wallpapers', w.id], ['thumbs', w.id]]),
      ...shortcuts.flatMap((s): [AssetStore, string][] => (s.icon?.kind === 'custom' ? [['icons', s.icon.assetId]] : [])),
    ]
    for (const [store, id] of wanted) {
      const blob = await assetGet(store, id)
      if (blob) assets[store]![id] = await blobToDataUrl(blob)
    }
  }

  const backup = { format: FORMAT, version: 1, exportedAt: new Date().toISOString(), settings, shortcuts, wallpapers: user, widgets, layout, assets }
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `pane-backup-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

/** Restores a backup: settings, shortcuts, widgets and layout are replaced, wallpapers are merged. */
export async function importBackup(file: File): Promise<string> {
  let data: Record<string, unknown>
  try {
    data = JSON.parse(await file.text())
  } catch {
    throw new Error('That file isn’t a Pane backup.')
  }
  if (data?.format !== FORMAT) throw new Error('That file isn’t a Pane backup.')

  const assets = (data.assets ?? {}) as Assets
  for (const store of ['wallpapers', 'thumbs', 'icons'] as const) {
    for (const [id, value] of Object.entries(assets[store] ?? {})) {
      const blob = typeof value === 'string' ? dataUrlToBlob(value) : null
      if (blob) await assetPut(store, id, blob)
    }
  }

  const current = useWallpapers.getState().user
  const imported: typeof current = []
  for (const meta of sanitizeWallpapers(data.wallpapers)) {
    if (!current.some((w) => w.id === meta.id) && (await assetGet('wallpapers', meta.id))) imported.push(meta)
  }
  const wallpapers = [...current, ...imported]

  const shortcuts = await Promise.all(
    sanitizeShortcuts(data.shortcuts).map(async (s) =>
      s.icon?.kind === 'custom' && !(await assetGet('icons', s.icon.assetId)) ? { ...s, icon: undefined } : s,
    ),
  )

  const settings = sanitizeSettings(data.settings)
  if (!findWallpaper(settings.wallpaper.activeId, wallpapers)) settings.wallpaper.activeId = DEFAULT_WALLPAPER_ID

  // A backup from before the board has no layout, so its stack is converted from its old grid and clock keys.
  let widgets = sanitizeWidgets(data.widgets, settings)
  let layout = sanitizeLayout(data.layout, new Set([SEARCH_ID, ADD_ID, ...shortcuts.map((s) => s.id), ...widgets.map((w) => w.id)]))
  if (data.layout === undefined) ({ widgets, positions: layout } = migrateToBoard(data.settings, shortcuts, settings))

  useWallpapers.setState({ user: wallpapers })
  useWidgets.setState({ widgets })
  useLayout.setState({ positions: layout })
  useShortcuts.setState({ shortcuts })
  useSettings.getState().replace(settings)
  return `Restored ${shortcuts.length} shortcut${shortcuts.length === 1 ? '' : 's'}${imported.length ? ` and ${imported.length} wallpaper${imported.length === 1 ? '' : 's'}` : ''}`
}
