import { describe, expect, it } from 'vitest'
import { needsResolve, sameIcon } from './favicon'

describe('icon choice', () => {
  it('never looks again for an icon the user chose, however low its resolution', () => {
    expect(needsResolve({ kind: 'monogram' })).toBe(true)
    expect(needsResolve({ kind: 'favicon', src: 'https://a.test/favicon.ico' })).toBe(true)
    expect(needsResolve({ kind: 'monogram', picked: true })).toBe(false)
    expect(needsResolve({ kind: 'favicon', src: 'https://a.test/favicon.ico', picked: true })).toBe(false)
  })

  it('matches the same image drawn the same way, ignoring what is recorded with it', () => {
    expect(sameIcon({ kind: 'favicon', src: 'x' }, { kind: 'favicon', src: 'x', picked: true })).toBe(true)
    expect(sameIcon({ kind: 'favicon', src: 'x' }, { kind: 'touch', src: 'x' })).toBe(false)
    expect(sameIcon({ kind: 'chrome', checkedAt: 1 }, { kind: 'chrome' })).toBe(true)
    expect(sameIcon({ kind: 'custom', assetId: 'a' }, { kind: 'custom', assetId: 'b' })).toBe(false)
    expect(sameIcon(undefined, { kind: 'monogram' })).toBe(false)
  })
})
