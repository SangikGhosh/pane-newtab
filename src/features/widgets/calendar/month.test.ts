import { describe, expect, it } from 'vitest'
import { eventsOn, firstWeekday, monthMatrix, type CalEvent } from './month'

const event = (id: string, start: Date, end: Date, allDay = false): CalEvent => ({ id, title: id, start, end, allDay })

describe('firstWeekday', () => {
  it('follows the locale', () => {
    expect(firstWeekday('en-US')).toBe(0)
    expect(firstWeekday('en-GB')).toBe(1)
  })
})

describe('monthMatrix', () => {
  it('lays out February 2026 in four Sunday-first weeks', () => {
    const rows = monthMatrix(2026, 1, 0)
    expect(rows).toHaveLength(4)
    expect(rows[0]).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(rows[3]?.at(-1)).toBe(28)
  })

  it('pads the start of January 2026 with three blanks on a Monday-first week', () => {
    const rows = monthMatrix(2026, 0, 1)
    expect(rows[0]?.slice(0, 4)).toEqual([null, null, null, 1])
    expect(rows.every((row) => row.length === 7)).toBe(true)
  })
})

describe('eventsOn', () => {
  it('includes a multi-day event on its middle day, all-day first', () => {
    const trip = event('trip', new Date(2026, 5, 1, 9), new Date(2026, 5, 3, 17))
    const holiday = event('holiday', new Date(2026, 5, 2), new Date(2026, 5, 3), true)
    const early = event('early', new Date(2026, 5, 2, 8), new Date(2026, 5, 2, 9))
    const other = event('other', new Date(2026, 5, 5, 8), new Date(2026, 5, 5, 9))
    expect(eventsOn([trip, early, holiday, other], new Date(2026, 5, 2, 12)).map((e) => e.id)).toEqual(['holiday', 'trip', 'early'])
  })

  it('treats an end at midnight as exclusive', () => {
    const night = event('night', new Date(2026, 5, 1, 22), new Date(2026, 5, 2))
    expect(eventsOn([night], new Date(2026, 5, 2))).toEqual([])
  })
})
