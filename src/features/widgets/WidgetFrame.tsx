import { animate, useReducedMotionConfig, type AnimationPlaybackControls } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, type ComponentType, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { spring } from '../../design/motion'
import { useLiquidGlass } from '../../lib/liquidGlass'
import { useEscape } from '../../lib/useEscape'
import { useBoardUI } from '../../state/board'
import { useSettings } from '../../state/settings'
import { useUI } from '../../state/ui'
import { menuPoint } from '../shortcuts/actions'
import { resizeWidget, shownSize, widgetMenu, widgetSizes } from './actions'
import { isPlated, paintsOwn, PLATE_KEYS, widgetSpan, type Widget } from './defs'
import { REGISTRY, type WidgetProps } from './registry'

type Edge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

/**
 * The surface every widget sits on: liquid glass (unless the widget paints its own, as clock faces
 * do) and the right-click menu. Its Resize item outlines the widget; dragging the outline's edges
 * or corners snaps the widget to the size nearest the pointer, as on a home screen. A new size
 * grows from the old one, with the same spring that moves the board's items.
 */
export function WidgetFrame({ widget, children, glass = true }: { widget: Widget; children: ReactNode; glass?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const outline = useRef<HTMLDivElement>(null)
  const cols = useBoardUI((s) => s.grid.cols)
  const resizing = useUI((s) => s.resizing === widget.id)
  // Some widgets' backgrounds are set on their Settings page: frosted, or clear glass as the others.
  const keys = glass && isPlated(widget.type) ? PLATE_KEYS[widget.type] : null
  const plated = keys !== null
  const frosted = useSettings((s) => !!keys && s.settings.widgets[keys.plate] === 'frosted')
  const opacity = useSettings((s) => (keys ? s.settings.widgets[keys.opacity] : 0))
  const tint = useSettings((s) => (keys ? s.settings.widgets[keys.tint] : 'auto'))
  useLiquidGlass(ref, { active: glass && !frosted, lens: 'large' })

  // The board swaps the item's cells at once; the widget eases from its last size to the new one,
  // pinned to the item's top-left, which the board's own spring moves.
  const reduced = useReducedMotionConfig()
  const last = useRef<{ width: number; height: number } | null>(null)
  const growth = useRef<AnimationPlaybackControls | null>(null)
  useEffect(() => {
    const el = ref.current!
    const observer = new ResizeObserver(() => {
      const { width, height } = el.getBoundingClientRect()
      last.current = { width, height }
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    const el = ref.current!
    const from = last.current
    growth.current?.stop()
    el.style.width = el.style.height = ''
    delete el.dataset.growing
    const to = el.getBoundingClientRect()
    if (reduced || !from || (Math.abs(from.width - to.width) < 1 && Math.abs(from.height - to.height) < 1)) return
    el.dataset.growing = ''
    const controls = animate(el, { width: [from.width, to.width], height: [from.height, to.height] }, spring.default)
    growth.current = controls
    controls.then(() => {
      if (growth.current !== controls) return
      el.style.width = el.style.height = ''
      delete el.dataset.growing
    })
  }, [widget.size, reduced])

  const stopResizing = () => useUI.getState().setResizing(null)
  useEscape(stopResizing, resizing)
  useEffect(() => {
    if (!resizing) return
    const onPointer = (e: globalThis.PointerEvent) => {
      const target = e.target as Node
      if (!ref.current?.contains(target) && !outline.current?.contains(target)) stopResizing()
    }
    addEventListener('pointerdown', onPointer, true)
    return () => removeEventListener('pointerdown', onPointer, true)
  }, [resizing])

  const onContextMenu = (event: React.MouseEvent) => {
    if ((event.target as Element).closest('input, textarea')) return
    event.preventDefault()
    event.stopPropagation()
    useUI.getState().openMenu({ ...menuPoint(event), entries: widgetMenu(widget) })
  }

  // Only the edges along which the widget's sizes differ.
  const sizes = widgetSizes(widget, cols)
  const spans = sizes.map((size) => widgetSpan({ ...widget, size }, cols))
  const wide = new Set(spans.map((s) => s.w)).size > 1
  const tall = new Set(spans.map((s) => s.h)).size > 1
  const edges = (['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'] as Edge[]).filter(
    (edge) => (wide || !/[ew]/.test(edge)) && (tall || !/[ns]/.test(edge)),
  )

  const onEdgePointerDown = (event: PointerEvent<HTMLDivElement>, edge: Edge) => {
    const view = useBoardUI.getState().view
    if (event.button !== 0 || !view) return
    event.preventDefault()
    const handle = event.currentTarget
    const box = ref.current!.getBoundingClientRect()
    const { cellW, cellH, gapX, gapY } = view.metrics
    // How far the dragged edges of a size would be from the pointer, in cells, with the other edges kept.
    const distance = (size: (typeof sizes)[number], x: number, y: number) => {
      const { w, h } = widgetSpan({ ...widget, size }, cols)
      const width = w * cellW + (w - 1) * gapX
      const height = h * cellH + (h - 1) * gapY
      let d = 0
      if (edge.includes('e')) d += Math.abs(x - box.left - width) / cellW
      if (edge.includes('w')) d += Math.abs(box.right - width - x) / cellW
      if (edge.includes('s')) d += Math.abs(y - box.top - height) / cellH
      if (edge.includes('n')) d += Math.abs(box.bottom - height - y) / cellH
      return d
    }
    const keep = { right: edge.includes('w'), bottom: edge.includes('n') }
    let current = shownSize(widget, cols)
    const move = (e: globalThis.PointerEvent) => {
      // Starting from the current size keeps it on ties.
      const nearest = sizes.reduce((best, size) => (distance(size, e.clientX, e.clientY) < distance(best, e.clientX, e.clientY) ? size : best), current)
      if (nearest === current) return
      resizeWidget(widget.id, nearest, keep)
      current = nearest
    }
    const root = document.documentElement
    const end = () => {
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', end)
      handle.removeEventListener('pointercancel', end)
      delete root.dataset.resizing
    }
    // The edge's cursor stays while the pointer runs ahead of the widget.
    root.style.setProperty('--resize-cursor', getComputedStyle(handle).cursor)
    root.dataset.resizing = ''
    handle.setPointerCapture(event.pointerId)
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', end)
    handle.addEventListener('pointercancel', end)
  }

  return (
    <>
      <div
        ref={ref}
        data-widget-id={widget.id}
        className={`widget${glass ? ` material mat-regular squircle shape-panel ${frosted ? `widget-frosted tint-${tint}` : `glass-clear${plated ? ' plate-adaptive' : ''}`}` : ''}`}
        style={plated ? ({ '--plate-opacity': opacity / 100 } as CSSProperties) : undefined}
        onContextMenu={onContextMenu}
      >
        {children}
      </div>
      {/* Beside the widget, not in it: a glass widget clips what lies outside its edge. */}
      {resizing && (
        <div ref={outline} className="widget-resize squircle" data-no-drag onContextMenu={onContextMenu}>
          {edges.map((edge) => (
            <div key={edge} data-edge={edge} onPointerDown={(e) => onEdgePointerDown(e, edge)} />
          ))}
        </div>
      )}
    </>
  )
}

/** A widget as it sits on the board, and as it is carried in the drag overlay. */
export function WidgetView({ widget }: { widget: Widget }) {
  const Component = REGISTRY[widget.type].Component as ComponentType<WidgetProps<typeof widget.type>>
  return (
    <WidgetFrame widget={widget} glass={!paintsOwn(widget.type)}>
      <Component widget={widget} size={widget.size} />
    </WidgetFrame>
  )
}
