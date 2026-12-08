import { describe, expect, it } from 'vitest'
import {
  anchor,
  clampSpan,
  centerX,
  dropAt,
  dropCentered,
  dropMid,
  nearMid,
  pageCount,
  placeNew,
  resolveLayout,
  tidyPage,
  type BoardItem,
  type Placed,
} from './layout'

const grid = { cols: 10, rows: 6 }
const one = { w: 1, h: 1 }
const item = (id: string, dx: number, dy: number, page = 0, span = one): BoardItem => ({
  id,
  span,
  saved: { page, dx, dy },
})
const placed = (id: string, page: number, x: number, y: number): Placed => ({ id, page, x, y, ...one })
const byId = (list: Placed[], id: string) => list.find((p) => p.id === id)!

describe('layout', () => {
  it('anchor centres the page', () => {
    expect(anchor({ cols: 10, rows: 6 })).toEqual({ x: 5, y: 3 })
    expect(anchor({ cols: 7, rows: 5 })).toEqual({ x: 3, y: 2 })
  })

  it('saved positions are centre-anchored', () => {
    const items = [item('a', -2, 1)]
    expect(resolveLayout(items, grid)[0]).toMatchObject({ x: 3, y: 4 })
    expect(resolveLayout(items, { cols: 14, rows: 8 })[0]).toMatchObject({ x: 5, y: 5 })
  })

  it('resolveLayout keeps conflict-free saved items in place', () => {
    const result = resolveLayout([item('a', 0, 0), item('b', 1, 0)], grid)
    expect(byId(result, 'a')).toMatchObject({ page: 0, x: 5, y: 3 })
    expect(byId(result, 'b')).toMatchObject({ page: 0, x: 6, y: 3 })
  })

  it('displaced items go to the nearest free spot', () => {
    const result = resolveLayout([item('a', 0, 0), item('b', 0, 0)], grid)
    expect(byId(result, 'a')).toMatchObject({ x: 5, y: 3 })
    expect(byId(result, 'b')).toMatchObject({ x: 5, y: 2 })
  })

  it('items off the page are fitted, not saved', () => {
    const items = [item('a', 6, 0)]
    const copy = structuredClone(items)
    const [a] = resolveLayout(items, grid)
    expect(a!.x + a!.w).toBeLessThanOrEqual(grid.cols)
    expect(items).toEqual(copy)
  })

  it('clamps spans wider than the page', () => {
    const g = { cols: 3, rows: 3 }
    expect(clampSpan({ w: 4, h: 4 }, g)).toEqual({ w: 3, h: 3 })
    const [a] = resolveLayout([item('a', 0, 0, 0, { w: 4, h: 4 })], g)
    expect(a).toMatchObject({ w: 3, h: 3 })
  })

  it('overflows to the next page', () => {
    const g = { cols: 2, rows: 2 }
    const items = [item('a', -1, -1), item('b', 0, -1), item('c', -1, 0), item('d', 0, 0), item('e', 0, 0)]
    const result = resolveLayout(items, g)
    expect(byId(result, 'e').page).toBe(1)
    expect(result.filter((p) => p.page === 0)).toHaveLength(4)
  })

  it('places items without a saved position last, near the anchor', () => {
    const result = resolveLayout([{ id: 'new', span: one }, item('a', 0, 0)], grid)
    expect(byId(result, 'a')).toMatchObject({ x: 5, y: 3 })
    expect(byId(result, 'new')).toMatchObject({ page: 0, x: 5, y: 2 })
  })

  it('dropAt snaps to the requested cell when free', () => {
    expect(dropAt([placed('a', 0, 0, 0)], one, 0, 4, 4, grid)).toEqual({ page: 0, x: 4, y: 4, ...one })
  })

  it('dropAt moves to the nearest free spot when blocked', () => {
    const result = dropAt([placed('a', 0, 4, 4)], one, 0, 4, 4, grid)
    expect(result).toEqual({ page: 0, x: 4, y: 3, ...one })
  })

  it('dropAt never moves others', () => {
    const others = [placed('a', 0, 4, 4)]
    const copy = structuredClone(others)
    dropAt(others, one, 0, 4, 4, grid)
    expect(others).toEqual(copy)
  })

  it('placeNew prefers the anchor', () => {
    expect(placeNew([], one, 0, grid)).toEqual({ page: 0, x: 5, y: 3 })
  })

  it('placeNew honours near', () => {
    expect(placeNew([], one, 0, grid, { x: 1, y: 1 })).toEqual({ page: 0, x: 1, y: 1 })
  })

  it('tidyPage packs reading order around the anchor', () => {
    const list = [placed('c', 0, 9, 5), placed('a', 0, 0, 0), placed('b', 0, 4, 1)]
    const result = tidyPage(list, 0, grid)
    expect(result.get('a')).toEqual({ x: 4, y: 3 })
    expect(result.get('b')).toEqual({ x: 5, y: 3 })
    expect(result.get('c')).toEqual({ x: 6, y: 3 })
  })

  it('tidyPage never produces overlaps', () => {
    const g = { cols: 4, rows: 6 }
    const list: Placed[] = [
      { id: 'a', page: 0, x: 0, y: 0, w: 4, h: 2 },
      { id: 'b', page: 0, x: 0, y: 2, w: 4, h: 4 },
    ]
    const cells = tidyPage(list, 0, g)
    const seen = new Set<string>()
    for (const p of list) {
      const { x, y } = cells.get(p.id)!
      for (let cx = x; cx < x + p.w; cx++) {
        for (let cy = y; cy < y + p.h; cy++) {
          expect(cx < g.cols && cy < g.rows).toBe(true)
          expect(seen.has(`${cx}:${cy}`)).toBe(false)
          seen.add(`${cx}:${cy}`)
        }
      }
    }
  })

  it('tidyPage clamps spans larger than the grid', () => {
    const g = { cols: 3, rows: 3 }
    const cells = tidyPage([{ id: 'a', page: 0, x: 0, y: 0, w: 5, h: 5 }], 0, g)
    expect(cells.get('a')).toEqual({ x: 0, y: 0 })
  })

  it('pageCount ignores trailing empty pages', () => {
    expect(pageCount([placed('a', 0, 0, 0), placed('b', 2, 0, 0)])).toBe(3)
    expect(pageCount([])).toBe(1)
  })

  it('is deterministic', () => {
    const items = [item('a', 0, 0), item('b', 0, 0), item('c', 9, 9), { id: 'd', span: { w: 2, h: 2 } }]
    expect(resolveLayout(items, grid)).toEqual(resolveLayout(items, grid))
  })
})

describe('centred items', () => {
  const bar = { w: 4, h: 1 }

  it('stay in the middle columns whatever their saved column, keeping their row', () => {
    const [search] = resolveLayout([{ ...item('search', -5, -2, 0, bar), centered: true }], grid)
    expect(search).toMatchObject({ x: centerX(bar, grid), y: anchor(grid).y - 2 })
    expect(centerX(bar, grid) * 2 + bar.w).toBe(grid.cols)
  })

  it('are placed before other items, which move aside', () => {
    const result = resolveLayout([item('a', 0, 0), { ...item('search', 0, 0, 0, bar), centered: true }], grid)
    expect(byId(result, 'search')).toMatchObject({ x: 3, y: 3 })
    expect(byId(result, 'a').y === 3 && byId(result, 'a').x >= 3 && byId(result, 'a').x < 7).toBe(false)
  })

  it('without a saved position, sit in the middle of the first page', () => {
    const [search] = resolveLayout([{ id: 'search', span: bar, centered: true }], grid)
    expect(search).toMatchObject({ page: 0, x: 3, y: anchor(grid).y })
  })

  it('dropCentered keeps the middle columns and takes the nearest free row', () => {
    expect(dropCentered([], bar, 0, 1, grid)).toMatchObject({ x: 3, y: 1 })
    expect(dropCentered([placed('a', 0, 4, 1)], bar, 0, 1, grid)).toMatchObject({ x: 3, y: 0 })
  })

  it('tidyPage leaves kept items where they are and packs the rest around them', () => {
    const list = [{ ...placed('search', 0, 3, 3), ...bar }, placed('a', 0, 0, 0), placed('b', 0, 9, 5)]
    const cells = tidyPage(list, 0, grid, ['search'])
    expect(cells.has('search')).toBe(false)
    for (const id of ['a', 'b']) {
      const { x, y } = cells.get(id)!
      expect(y === 3 && x >= 3 && x < 7).toBe(false)
    }
  })
})

describe('items in the exact middle', () => {
  const clock = { w: 5, h: 2 }
  const mid = (dy = 0, span = clock): BoardItem => ({ id: 'clock', span, saved: { page: 0, dx: 0, dy, mid: true } })

  it('sit half a cell over when the free columns are odd, taking both columns they overlap', () => {
    const [p] = resolveLayout([mid()], grid)
    expect(p).toMatchObject({ x: 2, w: 5, half: true })
    const blocked = resolveLayout([mid(), item('a', 2, 0)], grid)
    expect(byId(blocked, 'a')).not.toMatchObject({ x: 7, y: 3 })
  })

  it('need no shift when the free columns are even, and follow the middle when the page changes width', () => {
    expect(resolveLayout([mid(0, { w: 4, h: 2 })], grid)[0]).toMatchObject({ x: 3 })
    expect(resolveLayout([mid(0, { w: 4, h: 2 })], grid)[0]!.half).toBeUndefined()
    expect(resolveLayout([mid()], { cols: 9, rows: 6 })[0]).toMatchObject({ x: 2 })
    expect(resolveLayout([mid()], { cols: 9, rows: 6 })[0]!.half).toBeUndefined()
  })

  it('snap only close to the middle', () => {
    expect(nearMid(2.5, clock, grid)).toBe(true)
    expect(nearMid(2.7, clock, grid)).toBe(true)
    expect(nearMid(2, clock, grid)).toBe(false)
    expect(nearMid(0, { w: 10, h: 1 }, grid)).toBe(false)
  })

  it('a drop there needs both overlapped columns free', () => {
    expect(dropMid([], clock, 0, 1, grid)).toMatchObject({ x: 2, y: 1, half: true })
    expect(dropMid([placed('a', 0, 7, 1)], clock, 0, 1, grid)).toBeNull()
    expect(dropMid([placed('a', 0, 7, 3)], clock, 0, 1, grid)).not.toBeNull()
  })
})
