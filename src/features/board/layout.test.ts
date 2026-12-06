import { describe, expect, it } from 'vitest'
import {
  anchor,
  clampSpan,
  dropAt,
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

  it('pageCount ignores trailing empty pages', () => {
    expect(pageCount([placed('a', 0, 0, 0), placed('b', 2, 0, 0)])).toBe(3)
    expect(pageCount([])).toBe(1)
  })

  it('is deterministic', () => {
    const items = [item('a', 0, 0), item('b', 0, 0), item('c', 9, 9), { id: 'd', span: { w: 2, h: 2 } }]
    expect(resolveLayout(items, grid)).toEqual(resolveLayout(items, grid))
  })
})
