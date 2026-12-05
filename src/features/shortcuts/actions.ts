import { Clock3, Copy, Expand, ExternalLink, Image, Pencil, Plus, Settings2, Shrink, Trash2 } from 'lucide-react'
import { useSettings } from '../../state/settings'
import { useShortcuts, type Shortcut } from '../../state/shortcuts'
import { toast, useUI, type MenuEntry } from '../../state/ui'
import { navigate } from '../search/search'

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

export function backgroundMenu(): MenuEntry[] {
  const ui = useUI.getState()
  const { settings, update } = useSettings.getState()
  const { simple, visible } = settings.clock
  const wallpaper: MenuEntry = { label: 'Change Wallpaper…', icon: Image, onSelect: () => ui.openSettings('wallpaper') }
  const toggleSimple: MenuEntry = {
    label: simple ? 'Exit Simple Mode' : 'Simple Mode',
    icon: simple ? Shrink : Expand,
    onSelect: () => update('clock', { simple: !simple }),
  }
  const settingsEntry: MenuEntry = { label: 'Settings', icon: Settings2, onSelect: () => ui.openSettings() }
  if (simple) return [wallpaper, toggleSimple, 'separator', settingsEntry]

  const addClock: MenuEntry = {
    label: 'Add Clock…',
    icon: Clock3,
    onSelect: () => {
      update('clock', { visible: true })
      ui.openSettings('clock')
    },
  }
  return [
    { label: 'Add Shortcut…', icon: Plus, onSelect: () => ui.openEditor({ mode: 'add' }) },
    wallpaper,
    ...(visible ? [] : [addClock]),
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
