import { Copy, Expand, ExternalLink, Image, LayoutGrid, Pencil, Plus, Settings2, Shrink, Trash2 } from 'lucide-react'
import { useBoardUI } from '../../state/board'
import { useSettings } from '../../state/settings'
import { useShortcuts, type Shortcut } from '../../state/shortcuts'
import { toast, useUI, type MenuEntry } from '../../state/ui'
import { cellUnder } from '../board/drag'
import { anchor } from '../board/layout'
import { navigate } from '../search/search'

/** Removing keeps the shortcut's saved position, so Undo puts it back in the same spot. */
export function removeShortcut(id: string): void {
  const removed = useShortcuts.getState().remove(id)
  if (!removed) return
  toast(`Removed ${removed.shortcut.title}`, {
    action: { label: 'Undo', run: () => useShortcuts.getState().restore(removed.shortcut, removed.index) },
  })
}

export function shortcutMenu(shortcut: Shortcut): MenuEntry[] {
  return [
    { label: 'Open in New Tab', icon: ExternalLink, onSelect: () => navigate(shortcut.url, true) },
    {
      label: 'Copy Link',
      icon: Copy,
      onSelect: () => void navigator.clipboard.writeText(shortcut.url).then(() => toast('Link copied')),
    },
    'separator',
    { label: 'Edit…', icon: Pencil, onSelect: () => useUI.getState().openEditor({ mode: 'edit', id: shortcut.id }) },
    { label: 'Remove', icon: Trash2, danger: true, onSelect: () => removeShortcut(shortcut.id) },
  ]
}

/** `point`: where the menu was opened, which the "Here" entries add at. */
export function backgroundMenu(point?: { x: number; y: number }): MenuEntry[] {
  const ui = useUI.getState()
  const { settings, update } = useSettings.getState()
  const { simple } = settings.clock
  const wallpaper: MenuEntry = { label: 'Change Wallpaper…', icon: Image, onSelect: () => ui.openSettings('wallpaper') }
  const toggleSimple: MenuEntry = {
    label: simple ? 'Exit Simple Mode' : 'Simple Mode',
    icon: simple ? Shrink : Expand,
    onSelect: () => update('clock', { simple: !simple }),
  }
  const { page, grid, view } = useBoardUI.getState()
  const at = { page, ...(point && view ? cellUnder(point, view.element.getBoundingClientRect(), grid, view.metrics) : anchor(grid)) }
  const settingsEntry: MenuEntry = { label: 'Settings', icon: Settings2, onSelect: () => ui.openSettings() }
  if (simple) return [wallpaper, toggleSimple, 'separator', settingsEntry]

  return [
    { label: 'Add Shortcut Here…', icon: Plus, onSelect: () => ui.openEditor({ mode: 'add', at }) },
    { label: 'Add Widget Here…', icon: LayoutGrid, onSelect: () => ui.openGallery(at) },
    wallpaper,
    toggleSimple,
    'separator',
    settingsEntry,
  ]
}

/** Context-menu position; keyboard-invoked menus (no pointer position) open at the element. */
export function menuPoint(event: React.MouseEvent): { x: number; y: number } {
  if (event.clientX || event.clientY) return { x: event.clientX, y: event.clientY }
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.bottom }
}
