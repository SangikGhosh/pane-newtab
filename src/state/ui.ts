import type { LucideIcon } from 'lucide-react'
import { create } from 'zustand'
import type { BoardCell } from './board'

export type SettingsSection = 'general' | 'wallpaper' | 'appearance' | 'layout' | 'search' | 'widgets' | 'media' | 'advanced'

export type MenuEntry = { label: string; icon?: LucideIcon; onSelect: () => void; danger?: boolean; /** One of a set of choices: shows a check when chosen. */ checked?: boolean } | 'separator'

export interface MenuState {
  x: number
  y: number
  entries: MenuEntry[]
}

export interface Toast {
  id: number
  message: string
  tone?: 'default' | 'error'
  action?: { label: string; run: () => void }
}

type EditorState = { mode: 'add'; at?: BoardCell } | { mode: 'edit'; id: string } | null

interface UIState {
  settingsOpen: boolean
  section: SettingsSection
  editor: EditorState
  /** The widget whose options are open. */
  widgetOptions: string | null
  /** Where the widget gallery was opened from. */
  gallery: BoardCell | null
  menu: MenuState | null
  toast: Toast | null
  openSettings: (section?: SettingsSection) => void
  closeSettings: () => void
  setSection: (section: SettingsSection) => void
  openEditor: (editor: NonNullable<EditorState>) => void
  closeEditor: () => void
  openWidgetOptions: (id: string) => void
  closeWidgetOptions: () => void
  openGallery: (at: BoardCell) => void
  closeGallery: () => void
  openMenu: (menu: MenuState) => void
  closeMenu: () => void
  showToast: (toast: Omit<Toast, 'id'>) => void
  dismissToast: () => void
}

let toastId = 0

export const useUI = create<UIState>()((set) => ({
  settingsOpen: false,
  section: 'general',
  editor: null,
  widgetOptions: null,
  gallery: null,
  menu: null,
  toast: null,
  openSettings: (section) => set((s) => ({ settingsOpen: true, section: section ?? s.section, menu: null })),
  closeSettings: () => set({ settingsOpen: false }),
  setSection: (section) => set({ section }),
  openEditor: (editor) => set({ editor, menu: null }),
  closeEditor: () => set({ editor: null }),
  openWidgetOptions: (id) => set({ widgetOptions: id, menu: null }),
  closeWidgetOptions: () => set({ widgetOptions: null }),
  openGallery: (at) => set({ gallery: at, menu: null }),
  closeGallery: () => set({ gallery: null }),
  openMenu: (menu) => set({ menu }),
  closeMenu: () => set({ menu: null }),
  showToast: (toast) => set({ toast: { ...toast, id: ++toastId } }),
  dismissToast: () => set({ toast: null }),
}))

export const toast = (message: string, extra?: Omit<Toast, 'id' | 'message'>) =>
  useUI.getState().showToast({ message, ...extra })
