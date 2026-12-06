import { MoveDiagonal2 } from 'lucide-react'
import { useRef, type ComponentType, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { useLiquidGlass } from '../../lib/liquidGlass'
import { useBoardUI } from '../../state/board'
import { useUI } from '../../state/ui'
import { menuPoint } from '../shortcuts/actions'
import { resizeWidget, shownSize, SIZE_LABELS, widgetMenu, widgetSizes } from './actions'
import { WIDGET_DEFS, widgetSpan, type Widget } from './defs'
import { REGISTRY, type WidgetProps } from './registry'

/**
 * The surface every widget sits on: liquid glass (unless the widget paints its own, as clock faces
 * do), the right-click menu, and a corner grip for the widgets that come in more than one size.
 * Dragging the grip snaps the widget to the size nearest the pointer, as on a home screen; arrow
 * keys step through the sizes.
 */
export function WidgetFrame({ widget, children, glass = true }: { widget: Widget; children: ReactNode; glass?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const cols = useBoardUI((s) => s.grid.cols)
  const sizes = widgetSizes(widget, cols)
  const shown = shownSize(widget, cols)
  useLiquidGlass(ref, { active: glass, lens: 'large' })

  const onContextMenu = (event: React.MouseEvent) => {
    if ((event.target as Element).closest('input, textarea')) return
    event.preventDefault()
    event.stopPropagation()
    useUI.getState().openMenu({ ...menuPoint(event), entries: widgetMenu(widget, !!REGISTRY[widget.type].Options) })
  }

  const onGripPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    const view = useBoardUI.getState().view
    if (event.button !== 0 || !view) return
    event.preventDefault()
    const grip = event.currentTarget
    const box = ref.current!.getBoundingClientRect()
    const { cellW, cellH, gapX, gapY } = view.metrics
    // How far a size's bottom-right corner is from the pointer, in cells, from where the widget began.
    const distance = (size: (typeof sizes)[number], x: number, y: number) => {
      const { w, h } = widgetSpan({ ...widget, size }, cols)
      return Math.abs(x - box.left - (w * cellW + (w - 1) * gapX)) / cellW + Math.abs(y - box.top - (h * cellH + (h - 1) * gapY)) / cellH
    }
    let current = shown
    const move = (e: globalThis.PointerEvent) => {
      const nearest = sizes.reduce((best, size) => (distance(size, e.clientX, e.clientY) < distance(best, e.clientX, e.clientY) ? size : best))
      if (nearest === current) return
      current = nearest
      resizeWidget(widget.id, nearest)
    }
    const end = () => {
      grip.removeEventListener('pointermove', move)
      grip.removeEventListener('pointerup', end)
      grip.removeEventListener('pointercancel', end)
      delete grip.dataset.active
    }
    grip.setPointerCapture(event.pointerId)
    grip.dataset.active = ''
    grip.addEventListener('pointermove', move)
    grip.addEventListener('pointerup', end)
    grip.addEventListener('pointercancel', end)
  }

  const onGripKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const next = sizes[sizes.indexOf(shown) + step]
    if (next) resizeWidget(widget.id, next)
  }

  return (
    <div
      ref={ref}
      data-widget-id={widget.id}
      className={`widget${glass ? ' material mat-regular glass-clear squircle shape-panel' : ''}`}
      onContextMenu={onContextMenu}
    >
      {children}
      {sizes.length > 1 && (
        <button
          type="button"
          data-no-drag
          className="widget-grip"
          aria-label={`Resize ${WIDGET_DEFS[widget.type].name}, ${SIZE_LABELS[shown]}`}
          onPointerDown={onGripPointerDown}
          onKeyDown={onGripKeyDown}
        >
          <MoveDiagonal2 size={12} strokeWidth={2.4} aria-hidden />
        </button>
      )}
    </div>
  )
}

/** A widget as it sits on the board, and as it is carried in the drag overlay. */
export function WidgetView({ widget }: { widget: Widget }) {
  const Component = REGISTRY[widget.type].Component as ComponentType<WidgetProps<typeof widget.type>>
  return (
    <WidgetFrame widget={widget} glass={widget.type !== 'clock'}>
      <Component widget={widget} size={widget.size} />
    </WidgetFrame>
  )
}
