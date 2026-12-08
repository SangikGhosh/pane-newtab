export type NoteWeight = 400 | 500 | 600 | 700
export type NoteAlign = 'left' | 'center' | 'right'

export interface NoteConfig {
  title: string
  text: string
  bg: string
  ink: string
  /** Text size, in percent of the size's own. */
  scale: number
  weight: NoteWeight
  align: NoteAlign
}

export const NOTE_PRESETS = [
  { name: 'Butter Yellow', bg: '#ffe58a', ink: '#382900' },
  { name: 'Peach Fuzz', bg: '#ffbea3', ink: '#542516' },
  { name: 'Matcha Green', bg: '#d2e8a0', ink: '#293b15' },
  { name: 'Lavender', bg: '#dcd0ff', ink: '#39235f' },
  { name: 'Bubblegum Pink', bg: '#ffc6dd', ink: '#621d3d' },
  { name: 'Glacier Blue', bg: '#bde3ff', ink: '#173d62' },
  { name: 'Electric Lime', bg: '#ddf77a', ink: '#2c3908' },
  { name: 'Terracotta', bg: '#f4ab91', ink: '#572c20' },
  { name: 'Fresh Mint', bg: '#b9eedb', ink: '#164c39' },
  { name: 'Apricot', bg: '#ffd3a1', ink: '#593614' },
  { name: 'Warm Ivory', bg: '#f1ebdf', ink: '#332e25' },
  { name: 'Midnight', bg: '#25262b', ink: '#f5f3ff' },
] as const

export const NOTE_SCALE = [70, 160] as const
export const NOTE_WEIGHTS: readonly NoteWeight[] = [400, 500, 600, 700]
const ALIGNS: readonly NoteAlign[] = ['left', 'center', 'right']

export const noteDefaults = (): NoteConfig => ({ title: '', text: '', bg: NOTE_PRESETS[0].bg, ink: NOTE_PRESETS[0].ink, scale: 100, weight: 600, align: 'left' })

/** Starts editing the note on the board, with the caret after its text. */
export function focusNote(id: string): void {
  const field = document.querySelector<HTMLTextAreaElement>(`[data-widget-id="${CSS.escape(id)}"] .note-text`)
  if (!field || document.activeElement === field) return
  field.focus({ preventScroll: true })
  field.setSelectionRange(field.value.length, field.value.length)
}

const hex =(value: unknown, fallback: string) => (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : fallback)

export function sanitizeNote(value: unknown): NoteConfig {
  const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>
  const base = noteDefaults()
  const scale = typeof v.scale === 'number' && Number.isFinite(v.scale) ? Math.round(v.scale) : base.scale
  return {
    title: typeof v.title === 'string' ? v.title.slice(0, 80) : base.title,
    text: typeof v.text === 'string' ? v.text.slice(0, 2000) : base.text,
    bg: hex(v.bg, base.bg),
    ink: hex(v.ink, base.ink),
    scale: Math.min(NOTE_SCALE[1], Math.max(NOTE_SCALE[0], scale)),
    weight: NOTE_WEIGHTS.find((w) => w === v.weight) ?? base.weight,
    align: ALIGNS.find((a) => a === v.align) ?? base.align,
  }
}
