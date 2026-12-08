import type { Settings } from '../../state/settings'
import type { PageGrid, Span } from './layout'

export interface Metrics {
  cellW: number
  cellH: number
  gapX: number
  gapY: number
  pitchX: number
  pitchY: number
}

/** The bottom margin clears the page dots and the settings button. */
export const BOARD_MARGIN = { top: 24, side: 24, bottom: 72 }

export function boardMetrics(grid: Settings['grid']): Metrics {
  const cellW = grid.iconSize * 1.32
  const cellH = grid.showLabels ? grid.iconSize + 8 + grid.labelSize * 1.35 : grid.iconSize
  return { cellW, cellH, gapX: grid.gapX, gapY: grid.gapY, pitchX: cellW + grid.gapX, pitchY: cellH + grid.gapY }
}

export function pageGrid(viewport: { width: number; height: number }, m: Metrics): PageGrid {
  const areaW = viewport.width - BOARD_MARGIN.side * 2
  const areaH = viewport.height - BOARD_MARGIN.top - BOARD_MARGIN.bottom
  return {
    cols: Math.max(1, Math.floor((areaW + m.gapX) / m.pitchX)),
    rows: Math.max(1, Math.floor((areaH + m.gapY) / m.pitchY)),
  }
}

/** Cells the search bar covers; one more when needed so equal columns are left either side and it sits in the exact middle. */
export function searchSpan(search: Settings['search'], m: Metrics, grid: PageGrid): Span {
  const w = Math.min(Math.max(Math.ceil((search.width + m.gapX) / m.pitchX), 1), grid.cols)
  return { w: (grid.cols - w) % 2 ? w + 1 : w, h: 1 }
}

/** Nearest cell for a dragged item's top-left, in pixels from the page grid's origin. */
export function cellAt(left: number, top: number, m: Metrics): { x: number; y: number } {
  return { x: Math.round(left / m.pitchX), y: Math.round(top / m.pitchY) }
}
