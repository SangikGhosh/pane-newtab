import type { LucideIcon } from 'lucide-react'
import { create } from 'zustand'

export type SettingsSection = 'general' | 'wallpaper' | 'appearance' | 'layout' | 'search' | 'clock' | 'media' | 'advanced'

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

type EditorState = { mode: 'add' } | { mode: 'edit'; id: string } | null

interface UIState {
  settingsOpen: boolean
  section: SettingsSection
  editor: EditorState
  menu: MenuState | null
  toast: Toast | null
  openSettings: (section?: SettingsSection) => void
  closeSettings: () => void
  setSection: (section: SettingsSection) => void
  openEditor: (editor: NonNullable<EditorState>) => void
  closeEditor: () => void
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
  menu: null,
  toast: null,
  openSettings: (section) => set((s) => ({ settingsOpen: true, section: section ?? s.section, menu: null })),
  closeSettings: () => set({ settingsOpen: false }),
  setSection: (section) => set({ section }),
  openEditor: (editor) => set({ editor, menu: null }),
  closeEditor: () => set({ editor: null }),
  openMenu: (menu) => set({ menu }),
  closeMenu: () => set({ menu: null }),
  showToast: (toast) => set({ toast: { ...toast, id: ++toastId } }),
  dismissToast: () => set({ toast: null }),
}))

export const toast = (message: string, extra?: Omit<Toast, 'id' | 'message'>) =>
  useUI.getState().showToast({ message, ...extra })
