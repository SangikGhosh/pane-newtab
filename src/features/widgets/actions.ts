import { SlidersHorizontal, Trash2 } from 'lucide-react'
import { placeOnBoard, useBoardUI, type BoardCell } from '../../state/board'
import { useLayout } from '../../state/layout'
import { useSettings } from '../../state/settings'
import { toast, useUI, type MenuEntry } from '../../state/ui'
import { newWidget, useWidgets } from '../../state/widgets'
import { dropAt, toPlacement } from '../board/layout'
import { faceSize, faceSizes } from '../clock/spans'
import { isExtension } from '../../lib/env'
import { WIDGET_DEFS, widgetSpan, type Widget, type WidgetSize, type WidgetType } from './defs'
import { requestStocksAccess } from './stocks/yahoo'

export const SIZE_LABELS: Record<WidgetSize, string> = { small: 'Small', medium: 'Medium', large: 'Large' }

/** The sizes the widget can be shown at on a page `cols` wide, smallest first. */
export function widgetSizes(widget: Widget, cols: number): WidgetSize[] {
  if (widget.type === 'clock') return faceSizes(widget.config.style, cols)
  const sizes: readonly WidgetSize[] = WIDGET_DEFS[widget.type].sizes
  return (['small', 'medium', 'large'] as const).filter((size) => sizes.includes(size))
}

/** The size actually shown: a clock face that does not fit the page falls back to medium. */
export function shownSize(widget: Widget, cols: number): WidgetSize {
  return widget.type === 'clock' ? faceSize(widget.config.style, widget.size, cols) : widget.size
}

/** Adding a Stocks widget asks for Yahoo access; this runs inside the click, so nothing may be awaited before the request. */
export function addWidget(type: WidgetType, at?: BoardCell): Widget {
  if (type === 'stocks' && isExtension) void requestStocksAccess()
  const widget = newWidget(type, useSettings.getState().settings)
  placeOnBoard(widget.id, widgetSpan(widget, useBoardUI.getState().grid.cols), at)
  useWidgets.getState().add(widget)
  return widget
}

/** Keeps the widget's top-left; if its new span is blocked, it moves to the nearest free spot, as a drop does. */
function refit(id: string): void {
  const { grid, placed } = useBoardUI.getState()
  const widget = useWidgets.getState().widgets.find((w) => w.id === id)
  const current = placed.find((p) => p.id === id)
  if (!widget || !current) return
  const spot = dropAt(placed.filter((p) => p.id !== id), widgetSpan(widget, grid.cols), current.page, current.x, current.y, grid)
  useLayout.getState().set(id, toPlacement(spot.page, spot.x, spot.y, grid))
}

export function resizeWidget(id: string, size: WidgetSize): void {
  const widget = useWidgets.getState().widgets.find((w) => w.id === id)
  if (!widget || !widgetSizes(widget, useBoardUI.getState().grid.cols).includes(size)) return
  useWidgets.getState().update(id, { size })
  refit(id)
}

/** For options that change a widget's span, such as a clock's face. */
export function configureWidget(id: string, config: object): void {
  useWidgets.getState().update(id, { config })
  refit(id)
}

export function removeWidget(id: string): void {
  const removed = useWidgets.getState().remove(id)
  if (!removed) return
  toast(`Removed ${WIDGET_DEFS[removed.widget.type].name}`, {
    // Its saved position stays, so Undo brings it back to the same spot.
    action: { label: 'Undo', run: () => useWidgets.getState().restore(removed.widget, removed.index) },
  })
}

/** `hasOptions`: the widget type has an Edit Widget… panel. */
export function widgetMenu(widget: Widget, hasOptions: boolean): MenuEntry[] {
  const cols = useBoardUI.getState().grid.cols
  const sizes = widgetSizes(widget, cols)
  const shown = shownSize(widget, cols)
  const ui = useUI.getState()
  const sizeEntries: MenuEntry[] =
    sizes.length > 1 ? [...sizes.map((size) => ({ label: SIZE_LABELS[size], checked: size === shown, onSelect: () => resizeWidget(widget.id, size) })), 'separator'] : []
  const edit: MenuEntry[] = hasOptions
    ? [{ label: 'Edit Widget…', icon: SlidersHorizontal, onSelect: () => ui.openWidgetOptions(widget.id) }]
    : []
  return [...sizeEntries, ...edit, { label: 'Remove Widget', icon: Trash2, danger: true, onSelect: () => removeWidget(widget.id) }]
}
