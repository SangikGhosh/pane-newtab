import type { WidgetConfigs } from '../defs'

type Focus = WidgetConfigs['focus']

const phaseMs = (c: Focus) => (c.phase === 'focus' ? c.focusMin : c.breakMin) * 60000

export const remaining = (c: Focus, now: number): number => (c.endsAt === null ? c.remainingMs : Math.max(0, c.endsAt - now))

export const finished = (c: Focus, now: number): boolean => c.endsAt !== null && now >= c.endsAt

export function start(c: Focus, now: number): Focus {
  if (c.endsAt !== null) return c
  return { ...c, endsAt: now + (c.remainingMs > 0 ? c.remainingMs : phaseMs(c)) }
}

export const pause = (c: Focus, now: number): Focus =>
  c.endsAt === null ? c : { ...c, endsAt: null, remainingMs: remaining(c, now) }

export const reset = (c: Focus): Focus => ({ ...c, endsAt: null, remainingMs: phaseMs(c) })

export const skip = (c: Focus): Focus => reset({ ...c, phase: c.phase === 'focus' ? 'break' : 'focus' })

/** The config with a phase length from typed text, clamped to 1-120 minutes; `null` if the text is not a number. */
export function setLength(c: Focus, key: 'focusMin' | 'breakMin', text: string): Focus | null {
  const minutes = Math.round(Number(text))
  if (!text.trim() || !Number.isFinite(minutes)) return null
  const next = { ...c, [key]: Math.min(120, Math.max(1, minutes)) }
  const isCurrentPhase = (key === 'focusMin') === (c.phase === 'focus')
  return c.endsAt === null && isCurrentPhase ? reset(next) : next
}
