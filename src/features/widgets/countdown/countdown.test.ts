import { describe, expect, it } from 'vitest'
import { countdown } from './countdown'

const now = new Date(2026, 11, 6, 15, 30)

describe('countdown', () => {
  it('counts calendar days to a future date', () => {
    expect(countdown({ date: '2026-12-07', time: '' }, now)).toEqual({ kind: 'future', days: 1 })
    expect(countdown({ date: '2027-01-01', time: '' }, now)).toEqual({ kind: 'future', days: 26 })
  })

  it('is today on the same date', () => {
    expect(countdown({ date: '2026-12-06', time: '' }, now)).toEqual({ kind: 'today', days: 0 })
  })

  it('counts days since a past date', () => {
    expect(countdown({ date: '2026-12-03', time: '' }, now)).toEqual({ kind: 'past', days: 3 })
  })

  it('gives hours when a time is set and less than a day is left', () => {
    expect(countdown({ date: '2026-12-06', time: '20:00' }, now)).toEqual({ kind: 'today', days: 0, hours: 5 })
    expect(countdown({ date: '2026-12-07', time: '09:00' }, now)).toEqual({ kind: 'today', days: 0, hours: 18 })
  })

  it('keeps counting days when a time is set and more than a day is left', () => {
    expect(countdown({ date: '2026-12-08', time: '09:00' }, now)).toEqual({ kind: 'future', days: 2 })
  })

  it('counts whole calendar days across a daylight-saving change', () => {
    expect(countdown({ date: '2026-03-10', time: '' }, new Date(2026, 2, 7, 12)).days).toBe(3)
    expect(countdown({ date: '2026-11-02', time: '' }, new Date(2026, 10, 1, 23, 30))).toEqual({ kind: 'future', days: 1 })
    expect(countdown({ date: '2026-03-08', time: '' }, new Date(2026, 2, 7, 23, 59))).toEqual({ kind: 'future', days: 1 })
  })
})
