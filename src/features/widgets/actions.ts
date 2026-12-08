import { Copy, Palette, PenLine, Scan, SlidersHorizontal, Trash2 } from 'lucide-react'
import { uid } from '../../lib/env'
import { placeOnBoard, useBoardUI, type BoardCell } from '../../state/board'
import { useLayout } from '../../state/layout'
import { useSettings } from '../../state/settings'
import { toast, useUI, type MenuEntry } from '../../state/ui'
import { newWidget, useWidgets } from '../../state/widgets'
import { dropAt, toPlacement } from '../board/layout'
import { faceSize, faceSizes } from '../clock/spans'
import { WIDGET_DEFS, widgetSpan, type Widget, type WidgetSize, type WidgetType } from './defs'
import { focusNote } from './note/note'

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

export function addWidget(type: WidgetType, at?: BoardCell, config?: object): Widget {
  const created = newWidget(type, useSettings.getState().settings)
  const widget = { ...created, config: { ...created.config, ...config } } as Widget
  placeOnBoard(widget.id, widgetSpan(widget, useBoardUI.getState().grid.cols), at)
  useWidgets.getState().add(widget)
  return widget
}

/** A copy of the widget, at its size, in the nearest free spot to it. */
export function duplicateWidget(id: string): Widget | undefined {
  const widget = useWidgets.getState().widgets.find((w) => w.id === id)
  if (!widget) return
  const { grid, placed } = useBoardUI.getState()
  const copy = { ...widget, id: uid() } as Widget
  const at = placed.find((p) => p.id === id)
  placeOnBoard(copy.id, widgetSpan(copy, grid.cols), at && { page: at.page, x: at.x, y: at.y })
  useWidgets.getState().add(copy)
  return copy
}

/**
 * Keeps the widget's top-left, moved by `dx`, `dy` cells; if its new span is blocked, it moves to
 * the nearest free spot, as a drop does.
 */
function refit(id: string, dx = 0, dy = 0): void {
  const { grid, placed } = useBoardUI.getState()
  const widget = useWidgets.getState().widgets.find((w) => w.id === id)
  const current = placed.find((p) => p.id === id)
  if (!widget || !current) return
  // A widget in the page's exact middle stays there; the board moves it aside if it no longer fits.
  const saved = useLayout.getState().positions[id]
  if (saved?.mid) return useLayout.getState().set(id, { ...saved, dy: saved.dy + dy })
  const spot = dropAt(placed.filter((p) => p.id !== id), widgetSpan(widget, grid.cols), current.page, current.x + dx, current.y + dy, grid)
  useLayout.getState().set(id, toPlacement(spot.page, spot.x, spot.y, grid))
}

/** `keep`: the edges that stay put, as when the widget is resized from its left or top edge. */
export function resizeWidget(id: string, size: WidgetSize, keep: { right?: boolean; bottom?: boolean } = {}): void {
  const cols = useBoardUI.getState().grid.cols
  const widget = useWidgets.getState().widgets.find((w) => w.id === id)
  if (!widget || !widgetSizes(widget, cols).includes(size)) return
  const before = widgetSpan(widget, cols)
  const after = widgetSpan({ ...widget, size }, cols)
  useWidgets.getState().update(id, { size })
  refit(id, keep.right ? before.w - after.w : 0, keep.bottom ? before.h - after.h : 0)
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

export function widgetMenu(widget: Widget): MenuEntry[] {
  const cols = useBoardUI.getState().grid.cols
  const sizes = widgetSizes(widget, cols)
  const shown = shownSize(widget, cols)
  const ui = useUI.getState()
  if (widget.type === 'note') {
    return [
      { label: 'Edit Note', icon: PenLine, onSelect: () => focusNote(widget.id) },
      { label: 'Customise…', icon: Palette, onSelect: () => ui.openWidgetPage(widget.id) },
      { label: 'Resize', icon: Scan, onSelect: () => ui.setResizing(widget.id) },
      { label: 'Duplicate', icon: Copy, onSelect: () => duplicateWidget(widget.id) },
      'separator',
      { label: 'Delete', icon: Trash2, danger: true, onSelect: () => removeWidget(widget.id) },
    ]
  }
  const sizeEntries: MenuEntry[] =
    sizes.length > 1
      ? [
          ...sizes.map((size) => ({ label: SIZE_LABELS[size], checked: size === shown, onSelect: () => resizeWidget(widget.id, size) })),
          'separator',
          { label: 'Resize', icon: Scan, onSelect: () => ui.setResizing(widget.id) },
        ]
      : []
  return [
    ...sizeEntries,
    { label: 'Edit Widget…', icon: SlidersHorizontal, onSelect: () => ui.openWidgetPage(widget.id) },
    { label: 'Remove Widget', icon: Trash2, danger: true, onSelect: () => removeWidget(widget.id) },
  ]
}
