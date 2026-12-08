import { describe, expect, it } from 'vitest'
import { NOTE_PRESETS, noteDefaults, sanitizeNote } from './note'

describe('sticky note', () => {
  it('keeps a valid note', () => {
    const note = { title: 'Ideas', text: 'Line one\nLine two', bg: '#25262b', ink: '#f5f3ff', scale: 130, weight: 400, align: 'center' }
    expect(sanitizeNote(note)).toEqual(note)
  })

  it('replaces bad values with the defaults and clamps the text size', () => {
    expect(sanitizeNote({ bg: 'red', ink: 3, weight: 450, align: 'justify', title: 7 })).toEqual(noteDefaults())
    expect(sanitizeNote({ scale: 400 }).scale).toBe(160)
    expect(sanitizeNote({ scale: 10 }).scale).toBe(70)
    expect(sanitizeNote({ bg: '#FFE58A' }).bg).toBe('#ffe58a')
  })

  it('has twelve distinct presets, the first being the default', () => {
    expect(NOTE_PRESETS).toHaveLength(12)
    expect(new Set(NOTE_PRESETS.map((p) => p.bg)).size).toBe(12)
    expect({ bg: noteDefaults().bg, ink: noteDefaults().ink }).toEqual({ bg: NOTE_PRESETS[0].bg, ink: NOTE_PRESETS[0].ink })
  })

})
