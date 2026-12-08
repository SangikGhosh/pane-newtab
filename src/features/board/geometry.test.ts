import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../../state/settings'
import { BOARD_MARGIN, boardMetrics, cellAt, pageGrid, searchSpan } from './geometry'

const { grid, search } = DEFAULT_SETTINGS

describe('boardMetrics', () => {
  it('derives cell size from icon size and label settings', () => {
    const m = boardMetrics({ ...grid, iconSize: 60, labelSize: 12, showLabels: true, gapX: 28, gapY: 24 })
    expect(m.cellW).toBeCloseTo(79.2)
    expect(m.cellH).toBeCloseTo(60 + 8 + 12 * 1.35)
    expect(m.pitchX).toBeCloseTo(m.cellW + 28)
    expect(m.pitchY).toBeCloseTo(m.cellH + 24)
  })

  it('drops the label allowance when labels are hidden', () => {
    expect(boardMetrics({ ...grid, showLabels: false }).cellH).toBe(grid.iconSize)
  })
})

describe('pageGrid', () => {
  it('fits whole cells inside the margins', () => {
    const m = boardMetrics(grid)
    const v = { width: 1440, height: 900 }
    const g = pageGrid(v, m)
    const areaW = v.width - BOARD_MARGIN.side * 2
    const areaH = v.height - BOARD_MARGIN.top - BOARD_MARGIN.bottom
    expect(g.cols * m.pitchX - m.gapX).toBeLessThanOrEqual(areaW)
    expect((g.cols + 1) * m.pitchX - m.gapX).toBeGreaterThan(areaW)
    expect(g.rows * m.pitchY - m.gapY).toBeLessThanOrEqual(areaH)
    expect((g.rows + 1) * m.pitchY - m.gapY).toBeGreaterThan(areaH)
  })

  it('never returns less than 1x1', () => {
    expect(pageGrid({ width: 200, height: 150 }, boardMetrics(grid))).toEqual({ cols: 1, rows: 1 })
  })
})

describe('searchSpan', () => {
  it('covers the search width and leaves equal columns either side, on odd and even pages', () => {
    const m = boardMetrics(grid)
    const needed = Math.ceil((560 + m.gapX) / m.pitchX)
    for (const cols of [19, 20]) {
      const { w } = searchSpan(search, m, { cols, rows: 5 })
      expect(w - needed).toBeGreaterThanOrEqual(0)
      expect(w - needed).toBeLessThanOrEqual(1)
      expect((cols - w) % 2).toBe(0)
    }
  })

  it('clamps to the page columns', () => {
    expect(searchSpan(search, boardMetrics(grid), { cols: 2, rows: 5 }).w).toBe(2)
  })
})

describe('cellAt', () => {
  it('rounds to the nearest cell', () => {
    const m = boardMetrics(grid)
    expect(cellAt(m.pitchX * 2.4, m.pitchY * 1.6, m)).toEqual({ x: 2, y: 2 })
  })
})
