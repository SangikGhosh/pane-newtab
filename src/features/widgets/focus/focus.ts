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
