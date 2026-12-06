import { describe, expect, it } from 'vitest'
import type { WidgetConfigs } from '../defs'
import { finished, pause, remaining, reset, setLength, skip, start } from './focus'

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

describe('setLength', () => {
  it('sets a clamped length and resets an idle current phase', () => {
    expect(setLength({ ...idle, remainingMs: 1000 }, 'focusMin', '30')).toMatchObject({ focusMin: 30, remainingMs: 30 * 60000 })
    expect(setLength(idle, 'focusMin', '500')?.focusMin).toBe(120)
    expect(setLength(idle, 'breakMin', '0')?.breakMin).toBe(1)
  })

  it('leaves the running timer and the other phase alone', () => {
    const running = start(idle, 0)
    expect(setLength(running, 'focusMin', '30')).toMatchObject({ focusMin: 30, endsAt: running.endsAt, remainingMs: running.remainingMs })
    expect(setLength(idle, 'breakMin', '10')).toMatchObject({ breakMin: 10, remainingMs: 25 * 60000 })
  })

  it('is null for an empty or invalid draft, so the old value is kept', () => {
    expect(setLength(idle, 'focusMin', '')).toBeNull()
    expect(setLength(idle, 'focusMin', ' ')).toBeNull()
    expect(setLength(idle, 'focusMin', 'abc')).toBeNull()
  })
})
