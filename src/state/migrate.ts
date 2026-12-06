import { boardMetrics, searchSpan } from '../features/board/geometry'
import type { PageGrid, Placement } from '../features/board/layout'
import { faceSpan } from '../features/clock/spans'
import type { Widget } from '../features/widgets/defs'
import { uid } from '../lib/env'
import { ADD_ID, SEARCH_ID } from './layout'
import { CLOCK_SIZES, CLOCK_STYLES, type Settings } from './settings'
import type { Shortcut } from './shortcuts'

const DEFAULT_COLUMNS = 6
/** Wide enough that the search bar is never clamped while laying out. */
const VIRTUAL_GRID: PageGrid = { cols: 200, rows: 200 }

const record = (value: unknown): Record<string, unknown> => (value && typeof value === 'object' ? (value as Record<string, unknown>) : {})

/**
 * Converts the old fixed stack (search bar, then shortcuts and the clock in rows, then the Add tile)
 * into board positions on page 0, centred on the anchor like the stack was.
 * `rawSettings` is the stored, unsanitised object, which still has the old grid and clock keys.
 */
export function migrateToBoard(
  rawSettings: unknown,
  shortcuts: Shortcut[],
  settings: Settings,
): { widgets: Widget[]; positions: Record<string, Placement> } {
  const raw = record(rawSettings)
  const rawGrid = record(raw.grid)
  const rawClock = record(raw.clock)
  const columns = Number.isInteger(rawGrid.columns) ? Math.min(10, Math.max(2, rawGrid.columns as number)) : DEFAULT_COLUMNS

  const widgets: Widget[] = []
  const flow: { id: string; w: number; h: number }[] = shortcuts.map((s) => ({ id: s.id, w: 1, h: 1 }))
  if (rawClock.visible === true) {
    const style = CLOCK_STYLES.find((s) => s === rawClock.style) ?? settings.clock.style
    const size = CLOCK_SIZES.find((s) => s === rawClock.size) ?? settings.clock.size
    const [w, h] = faceSpan(style, size, columns)
    const widget: Widget = { id: uid(), type: 'clock', size, config: { style } }
    widgets.push(widget)
    const index = Number.isInteger(rawClock.index) ? Math.min(Math.max(rawClock.index as number, 0), flow.length) : 0
    flow.splice(index, 0, { id: widget.id, w, h })
  }
  flow.push({ id: ADD_ID, w: 1, h: 1 })

  const cells: { id: string; x: number; y: number }[] = []
  let x = 0
  let y = 0
  let rowHeight = 0
  for (const { id, w, h } of flow) {
    if (x + w > columns) {
      y += rowHeight
      x = 0
      rowHeight = 0
    }
    cells.push({ id, x, y })
    x += w
    rowHeight = Math.max(rowHeight, h)
  }

  const search = settings.search.visible ? searchSpan(settings.search, boardMetrics(settings.grid), VIRTUAL_GRID) : null
  const searchRows = search ? 1 : 0
  const top = -Math.floor((searchRows + y + rowHeight) / 2)

  const positions: Record<string, Placement> = {}
  if (search) positions[SEARCH_ID] = { page: 0, dx: -Math.floor(search.w / 2), dy: top }
  for (const cell of cells) {
    positions[cell.id] = { page: 0, dx: cell.x - Math.floor(columns / 2), dy: top + searchRows + cell.y }
  }
  return { widgets, positions }
}
