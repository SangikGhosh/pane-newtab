import { describe, expect, it } from 'vitest'
import { MAX_PAGES, sanitizeLayout } from './layout'

describe('sanitizeLayout', () => {
  it('drops bad entries and keeps valid ones', () => {
    const known = new Set(['a', 'b', 'c', 'd', 'e', 'f'])
    const result = sanitizeLayout(
      {
        a: { page: 0, dx: -2, dy: 3 },
        b: { page: 0, dx: 1.5, dy: 0 },
        c: { page: 0, dx: NaN, dy: 0 },
        d: { page: 0, dx: '1', dy: 0 },
        e: { page: -1, dx: 0, dy: 0 },
        f: { page: 2, dx: 0, dy: 0 },
        ghost: { page: 0, dx: 0, dy: 0 },
      },
      known,
    )
    expect(result).toEqual({ a: { page: 0, dx: -2, dy: 3 }, f: { page: 2, dx: 0, dy: 0 } })
  })

  it('keeps the exact-middle flag only when it is true', () => {
    expect(sanitizeLayout({ a: { page: 0, dx: 0, dy: 0, mid: true }, b: { page: 0, dx: 0, dy: 0, mid: 'yes' } })).toEqual({
      a: { page: 0, dx: 0, dy: 0, mid: true },
      b: { page: 0, dx: 0, dy: 0 },
    })
  })

  it('drops a page index past the last possible page', () => {
    const known = new Set(['a', 'b', 'c'])
    const result = sanitizeLayout({ a: { page: MAX_PAGES - 1, dx: 0, dy: 0 }, b: { page: MAX_PAGES, dx: 0, dy: 0 }, c: { page: 1e300, dx: 0, dy: 0 } }, known)
    expect(result).toEqual({ a: { page: MAX_PAGES - 1, dx: 0, dy: 0 } })
  })

  it('keeps positions of any id when no ids are given', () => {
    expect(sanitizeLayout({ ghost: { page: 0, dx: 1, dy: 0 } })).toEqual({ ghost: { page: 0, dx: 1, dy: 0 } })
  })

  it('returns an empty layout for non-objects', () => {
    expect(sanitizeLayout(null, new Set(['a']))).toEqual({})
    expect(sanitizeLayout([1], new Set(['a']))).toEqual({})
  })
})
