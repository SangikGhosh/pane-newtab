import { useBoardUI } from '../../state/board'
import { SEARCH_ID, useLayout } from '../../state/layout'
import { migrateToBoard } from '../../state/migrate'
import { useSettings } from '../../state/settings'
import { useShortcuts } from '../../state/shortcuts'
import { toast } from '../../state/ui'
import { useWidgets } from '../../state/widgets'
import { boardMetrics } from './geometry'
import { resolveLayout, tidyPage, toPlacement, type Placement } from './layout'
import { boardEntries, toItem } from './useBoard'

/** The width of the default arrangement, as the old stack's default. */
const DEFAULT_COLUMNS = 6

function undoLayoutTo(message: string, previous: Record<string, Placement>): void {
  toast(message, { action: { label: 'Undo', run: () => useLayout.setState({ positions: previous }) } })
}

/** Repacks the current page around its centre, in reading order. */
export function tidyCurrentPage(): void {
  const { page, grid, placed } = useBoardUI.getState()
  const cells = tidyPage(placed, page, grid, [SEARCH_ID])
  if (cells.size === 0) return
  const previous = useLayout.getState().positions
  useLayout.getState().setMany(Object.fromEntries([...cells].map(([id, { x, y }]) => [id, toPlacement(page, x, y, grid)])))
  undoLayoutTo('Tidied up this page', previous)
}

/** The first-run arrangement for the current items; widgets go to the nearest free spots around it. */
export function resetLayout(): void {
  const { settings } = useSettings.getState()
  const shortcuts = useShortcuts.getState().shortcuts
  const widgets = useWidgets.getState().widgets
  const { grid } = useBoardUI.getState()
  const { positions } = migrateToBoard({ grid: { columns: Math.min(DEFAULT_COLUMNS, grid.cols) } }, shortcuts, settings)
  const entries = boardEntries({ settings, shortcuts, widgets }, boardMetrics(settings.grid), grid)
  const placed = resolveLayout(entries.map((e) => toItem(e, positions[e.id])), grid)
  const next = { ...positions }
  for (const { id, page, x, y } of placed) next[id] ??= toPlacement(page, x, y, grid)

  const previous = useLayout.getState().positions
  useLayout.setState({ positions: next })
  undoLayoutTo('Layout reset', previous)
}
