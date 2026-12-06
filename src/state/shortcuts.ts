import { create } from 'zustand'
import { uid } from '../lib/env'
import { normalizeUrl } from '../lib/url'

export type ShortcutIcon =
  /** Remote apple-touch-icon: high resolution, drawn full-bleed. */
  | { kind: 'touch'; src: string }
  /** Remote favicon file, drawn inset on the plate. checkedAt marks a low-resolution favicon.ico. */
  | { kind: 'favicon'; src: string; checkedAt?: number }
  /** Chrome's local favicon cache (_favicon API), drawn inset. Low resolution, so checkedAt lets it look again. */
  | { kind: 'chrome'; checkedAt?: number }
  /** User upload stored in IndexedDB, drawn full-bleed. */
  | { kind: 'custom'; assetId: string }
  /** No icon found; checkedAt lets it look again later (e.g. once Chrome has cached a favicon). */
  | { kind: 'monogram'; checkedAt?: number }

export interface Shortcut {
  id: string
  url: string
  title: string
  icon?: ShortcutIcon
}

interface ShortcutsState {
  shortcuts: Shortcut[]
  add: (input: Omit<Shortcut, 'id'>) => Shortcut
  update: (id: string, patch: Partial<Omit<Shortcut, 'id'>>) => void
  remove: (id: string) => { shortcut: Shortcut; index: number } | null
  restore: (shortcut: Shortcut, index: number) => void
  /** Puts the shortcuts in the order of `ids`. */
  arrange: (ids: string[]) => void
}

export const useShortcuts = create<ShortcutsState>()((set, get) => ({
  shortcuts: [],
  add: (input) => {
    const shortcut = { ...input, id: uid() }
    set((state) => ({ shortcuts: [...state.shortcuts, shortcut] }))
    return shortcut
  },
  update: (id, patch) =>
    set((state) => ({ shortcuts: state.shortcuts.map((s) => (s.id === id ? { ...s, ...patch } : s)) })),
  remove: (id) => {
    const index = get().shortcuts.findIndex((s) => s.id === id)
    const shortcut = get().shortcuts[index]
    if (!shortcut) return null
    set((state) => ({ shortcuts: state.shortcuts.filter((s) => s.id !== id) }))
    return { shortcut, index }
  },
  restore: (shortcut, index) =>
    set((state) => {
      const next = [...state.shortcuts]
      next.splice(Math.min(index, next.length), 0, shortcut)
      return { shortcuts: next }
    }),
  arrange: (ids) =>
    set((state) => {
      const byId = new Map(state.shortcuts.map((s) => [s.id, s]))
      const next = ids.flatMap((id) => byId.get(id) ?? [])
      return next.length === state.shortcuts.length ? { shortcuts: next } : state
    }),
}))

const ICON_KINDS = new Set(['touch', 'favicon', 'chrome', 'custom', 'monogram'])

function sanitizeIcon(icon: unknown): ShortcutIcon | undefined {
  if (!icon || typeof icon !== 'object') return undefined
  const value = icon as Record<string, unknown>
  if (typeof value.kind !== 'string' || !ICON_KINDS.has(value.kind)) return undefined
  if ((value.kind === 'touch' || value.kind === 'favicon') && typeof value.src !== 'string') return undefined
  if (value.kind === 'custom' && typeof value.assetId !== 'string') return undefined
  return value as ShortcutIcon
}

export function sanitizeShortcuts(input: unknown): Shortcut[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  const result: Shortcut[] = []
  for (const item of input) {
    if (!item || typeof item !== 'object') continue
    const { id, url, title, icon } = item as Record<string, unknown>
    const normalized = typeof url === 'string' ? normalizeUrl(url) : null
    if (!normalized) continue
    const safeId = typeof id === 'string' && !seen.has(id) ? id : uid()
    seen.add(safeId)
    result.push({ id: safeId, url: normalized, title: typeof title === 'string' ? title.slice(0, 80) : '', icon: sanitizeIcon(icon) })
  }
  return result
}

export function seedShortcuts(): Shortcut[] {
  return [
    ['https://www.google.com/', 'Google'],
    ['https://www.youtube.com/', 'YouTube'],
    ['https://github.com/', 'GitHub'],
    ['https://www.wikipedia.org/', 'Wikipedia'],
    ['https://mail.google.com/', 'Gmail'],
    ['https://www.reddit.com/', 'Reddit'],
  ].map(([url, title]) => ({ id: uid(), url: url!, title: title! }))
}
