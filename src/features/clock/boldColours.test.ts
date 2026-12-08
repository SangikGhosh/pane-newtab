import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../../state/settings'
import { BOLD_PRESETS, formatPaint, parsePaint } from './boldColours'

describe('Bold clock paints', () => {
  it('reads ink, colours and gradients', () => {
    expect(parsePaint('ink', '#000000')).toEqual({ from: 'ink', angle: 0 })
    expect(parsePaint('#FF453A', 'ink')).toEqual({ from: '#ff453a', angle: 0 })
    expect(parsePaint('#ff512f #dd2476 135', 'ink')).toEqual({ from: '#ff512f', to: '#dd2476', angle: 135 })
    expect(parsePaint('#ff512f #dd2476 -90', 'ink').angle).toBe(270)
  })

  it('falls back on anything else', () => {
    for (const bad of ['', 'red', '#fff', '#ff512f ink 90', '#ff512f #dd2476', '#ff512f #dd2476 x', 'ink ink 90']) {
      expect(parsePaint(bad, '#0a64ff')).toEqual({ from: '#0a64ff', angle: 0 })
    }
  })

  it('writes what it reads', () => {
    for (const value of ['ink', '#ff453a', '#ff512f #dd2476 135']) expect(formatPaint(parsePaint(value, 'ink'))).toBe(value)
  })

  it('has valid, distinct presets, the first being the default', () => {
    const [first] = BOLD_PRESETS
    const { boldTime, boldDots, boldDay } = DEFAULT_SETTINGS.clock
    expect([first!.time, first!.dots, first!.day]).toEqual([boldTime, boldDots, boldDay])
    const looks = new Set(BOLD_PRESETS.map((p) => `${p.time}|${p.dots}|${p.day}`))
    expect(looks.size).toBe(BOLD_PRESETS.length)
    for (const preset of BOLD_PRESETS) {
      for (const paint of [preset.time, preset.dots, preset.day]) expect(formatPaint(parsePaint(paint, ''))).toBe(paint)
    }
  })
})
