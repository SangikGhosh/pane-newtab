import { describe, expect, it } from 'vitest'
import type { WidgetConfigs } from '../defs'
import { finished, pause, remaining, reset, skip, start } from './focus'

const idle: WidgetConfigs['focus'] = { focusMin: 25, breakMin: 5, phase: 'focus', endsAt: null, remainingMs: 25 * 60000 }

describe('focus timer', () => {
  it('start sets the end time from the focus length', () => {
    expect(start(idle, 1000).endsAt).toBe(1000 + 25 * 60000)
  })

  it('pause stores what is left and clears the end time', () => {
    const paused = pause(start(idle, 0), 60_000)
    expect(paused.endsAt).toBeNull()
    expect(paused.remainingMs).toBe(24 * 60000)
  })

  it('start after a pause resumes from what was left', () => {
    const resumed = start(pause(start(idle, 0), 60_000), 100_000)
    expect(resumed.endsAt).toBe(100_000 + 24 * 60000)
  })

  it('start on a running timer changes nothing', () => {
    const running = start(idle, 0)
    expect(start(running, 5000)).toBe(running)
  })

  it('finished is true at the end time and not before', () => {
    const running = start(idle, 0)
    expect(finished(running, 25 * 60000 - 1)).toBe(false)
    expect(finished(running, 25 * 60000)).toBe(true)
    expect(finished(idle, 1e15)).toBe(false)
  })

  it('remaining counts down and stops at zero', () => {
    const running = start(idle, 0)
    expect(remaining(running, 60_000)).toBe(24 * 60000)
    expect(remaining(running, 1e12)).toBe(0)
    expect(remaining(idle, 5)).toBe(25 * 60000)
  })

  it('skip swaps the phase and resets its length', () => {
    const toBreak = skip(start(idle, 0))
    expect(toBreak).toMatchObject({ phase: 'break', endsAt: null, remainingMs: 5 * 60000 })
    expect(skip(toBreak)).toMatchObject({ phase: 'focus', endsAt: null, remainingMs: 25 * 60000 })
  })

  it('reset restores the full length of the current phase', () => {
    expect(reset(pause(start(idle, 0), 1000))).toEqual(idle)
  })
})
