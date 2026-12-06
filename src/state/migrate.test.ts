import { describe, expect, it } from 'vitest'
import { resolveLayout, type BoardItem } from '../features/board/layout'
import { ADD_ID, SEARCH_ID } from './layout'
import { migrateToBoard } from './migrate'
import { sanitizeSettings } from './settings'
import type { Shortcut } from './shortcuts'

const shortcuts: Shortcut[] = Array.from({ length: 6 }, (_, i) => ({ id: `s${i}`, url: `https://e${i}.com/`, title: `S${i}` }))
const migrate = (raw: unknown, list = shortcuts) => migrateToBoard(raw, list, sanitizeSettings(raw))
const clock = (extra: object) => ({ clock: { visible: true, index: 0, style: 'classic', size: 'medium', ...extra } })

describe('migrateToBoard', () => {
  it('lays out fresh defaults as search, shortcuts, then the Add tile, centred', () => {
    const { widgets, positions } = migrate({})
    expect(widgets).toEqual([])
    expect(positions[SEARCH_ID]).toEqual({ page: 0, dx: -3, dy: -1 })
    shortcuts.forEach((s, i) => expect(positions[s.id]).toEqual({ page: 0, dx: i - 3, dy: 0 }))
    expect(positions[ADD_ID]).toEqual({ page: 0, dx: -3, dy: 1 })
  })

  it('keeps the clock style and size and flows shortcuts around it', () => {
    const { widgets, positions } = migrate(clock({ index: 2, style: 'world', size: 'medium' }))
    expect(widgets).toHaveLength(1)
    const [widget] = widgets
    expect(widget).toMatchObject({ type: 'clock', size: 'medium', config: { style: 'world' } })
    expect(positions.s0).toEqual({ page: 0, dx: -3, dy: -1 })
    expect(positions.s1).toEqual({ page: 0, dx: -2, dy: -1 })
    expect(positions[widget!.id]).toEqual({ page: 0, dx: -1, dy: -1 })
    expect(positions.s2).toEqual({ page: 0, dx: -3, dy: 1 })
    expect(positions.s5).toEqual({ page: 0, dx: 0, dy: 1 })
    expect(positions[ADD_ID]).toEqual({ page: 0, dx: 1, dy: 1 })
  })

  it('uses the old column count', () => {
    const { positions } = migrate({ grid: { columns: 4 } })
    expect(positions.s0).toEqual({ page: 0, dx: -2, dy: 0 })
    expect(positions.s4).toEqual({ page: 0, dx: -2, dy: 1 })
  })

  it('creates no widget for a hidden clock', () => {
    expect(migrate(clock({ visible: false })).widgets).toEqual([])
  })

  it('starts shortcuts on the first row when search is hidden', () => {
    const { positions } = migrate({ search: { visible: false } })
    expect(positions[SEARCH_ID]).toBeUndefined()
    expect(positions.s0).toEqual({ page: 0, dx: -3, dy: -1 })
    expect(positions[ADD_ID]).toEqual({ page: 0, dx: -3, dy: 0 })
  })

  it('positions every item without overlap', () => {
    const { widgets, positions } = migrate(clock({ index: 3, style: 'lock', size: 'large' }))
    const spans: Record<string, { w: number; h: number }> = { [SEARCH_ID]: { w: 6, h: 1 } }
    for (const w of widgets) spans[w.id] = { w: 6, h: 3 }
    const items: BoardItem[] = Object.entries(positions).map(([id, saved]) => ({ id, span: spans[id] ?? { w: 1, h: 1 }, saved }))
    expect(items).toHaveLength(shortcuts.length + widgets.length + 2)
    const placed = resolveLayout(items, { cols: 40, rows: 40 })
    items.forEach((it, i) => expect(placed[i]).toMatchObject({ page: 0, x: 20 + it.saved!.dx, y: 20 + it.saved!.dy }))
  })

  it('migrates an old backup', () => {
    const old = { grid: { columns: 5, rows: 3, gapX: 20 }, search: { visible: true, width: 500 }, clock: { visible: true, index: 1, style: 'lock', size: 'small' } }
    const { widgets, positions } = migrate(old)
    expect(widgets[0]).toMatchObject({ size: 'small', config: { style: 'lock' } })
    for (const s of shortcuts) expect(positions[s.id]).toBeDefined()
  })
})
