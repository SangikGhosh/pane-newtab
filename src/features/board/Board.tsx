import {
  defaultDropAnimationSideEffects,
  DndContext,
  DragOverlay,
  getClientRect,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
  type DragCancelEvent,
  type DropAnimation,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { AnimatePresence, m, useReducedMotionConfig } from 'motion/react'
import { useEffect, useRef, useState, type WheelEvent } from 'react'
import { createPortal } from 'react-dom'
import { fade, spring } from '../../design/motion'
import { hasOpenLayer } from '../../lib/useEscape'
import { useBoardUI } from '../../state/board'
import { SEARCH_ID, useLayout } from '../../state/layout'
import { useShortcuts } from '../../state/shortcuts'
import { useWidgets } from '../../state/widgets'
import { WIDGET_DEFS } from '../widgets/defs'
import { WidgetView } from '../widgets/WidgetFrame'
import {
  BoardKeyboardSensor,
  BoardPointerSensor,
  cellKeyboardCoordinates,
  edgeSide,
  EDGE_HOLD_MS,
  gridOrigin,
  isEditableTarget,
  keyboardCell,
  suppressNextClick,
} from './drag'
import { BOARD_MARGIN, cellAt, type Metrics } from './geometry'
import { AddItem, DraggableItem, ItemGhost, SearchItem, ShortcutItem, TileBody } from './items'
import { dropAt, dropCentered, dropMid, nearMid, pageCount, toPlacement, type PageGrid, type Placed, type Span } from './layout'
import { PageDots } from './PageDots'
import { clampPage, initialWheel, useBoard, wheelStep, type BoardEntry } from './useBoard'

type Point = { x: number; y: number }

/** What a drag needs between events; render state is only the cell under the item. */
interface DragSession {
  id: string
  span: Span
  /** The item's top-left on screen when it was picked up; the overlay starts there. */
  start: Point
  /** The page grid's top-left on screen; every page puts its grid in the same place. */
  origin: Point
  board: DOMRect
  startPage: number
  maxPage: number
  /** The cell under the overlay's top-left. It may lie off the page; the drop finds the nearest free spot. */
  cell: Point
  /** Held close to the page's exact middle. */
  mid: boolean
  edge: -1 | 0 | 1
  edgeTimer: number
  announced: string
}

/** An item half a cell over keeps its width, moved right by margins. */
const area = (p: { x: number; y: number; w: number; h: number; half?: boolean }, m: Metrics) => ({
  gridColumn: `${p.x + 1} / span ${p.w}`,
  gridRow: `${p.y + 1} / span ${p.h}`,
  ...(p.half && { marginLeft: m.pitchX / 2, marginRight: -m.pitchX / 2 }),
})

type Landing = Omit<Placed, 'id'> & { mid?: boolean }

/**
 * The search bar only moves between rows: it always stays in the middle columns. Anything else held
 * near the page's exact middle lands there, when nothing is in the way.
 */
const landingSpot = (id: string, others: Placed[], span: Span, page: number, cell: Point, mid: boolean, grid: PageGrid): Landing => {
  if (id === SEARCH_ID) return dropCentered(others, span, page, cell.y, grid)
  const middle = mid && dropMid(others, span, page, cell.y, grid)
  return middle ? { ...middle, mid } : dropAt(others, span, page, cell.x, cell.y, grid)
}

const where = (t: { page: number; x: number; y: number }) => `page ${t.page + 1}, row ${t.y + 1}, column ${t.x + 1}`

const KEYBOARD_STEP = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'

export function Board() {
  const { ref, element, grid, metrics, placed, pages, entries } = useBoard()
  const storedPage = useBoardUI((s) => s.page)
  const setPage = useBoardUI((s) => s.setPage)
  const shortcuts = useShortcuts((s) => s.shortcuts)
  const widgets = useWidgets((s) => s.widgets)
  const reduced = useReducedMotionConfig()
  const wheel = useRef(initialWheel)
  const session = useRef<DragSession | null>(null)
  /** The overlay's final translate when it lands in the dropped item's cells. */
  const landing = useRef<Point>({ x: 0, y: 0 })
  const dropMessage = useRef('')
  const [drag, setDrag] = useState<{ id: string; span: Span; cell: Point; mid: boolean } | null>(null)
  const [settling, setSettling] = useState<string | null>(null)

  const others = drag ? placed.filter((p) => p.id !== drag.id) : placed
  // While dragging, one empty page past the last lets the item start a new page.
  const dragPages = (id: string) => Math.max(pages, pageCount(placed.filter((p) => p.id !== id)) + 1)
  const pageLimit = drag ? dragPages(drag.id) : pages
  const page = clampPage(storedPage, pageLimit)
  const shownPages = Math.max(pages, page + 1)
  const target = drag && landingSpot(drag.id, others, drag.span, page, drag.cell, drag.mid, grid)
  const dragEntry = drag && entries.get(drag.id)

  useEffect(() => {
    if (page !== storedPage) setPage(page)
  }, [page, storedPage, setPage])

  // Only the render that moves a dropped item skips its layout animation.
  useEffect(() => {
    if (settling) setSettling(null)
  }, [settling])

  useEffect(() => () => clearTimeout(session.current?.edgeTimer), [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.key !== 'PageUp' && event.key !== 'PageDown') || event.defaultPrevented || hasOpenLayer() || isEditableTarget(document.activeElement)) return
      event.preventDefault()
      setPage(clampPage(useBoardUI.getState().page + (event.key === 'PageDown' ? 1 : -1), pageLimit))
    }
    addEventListener('keydown', onKeyDown)
    return () => removeEventListener('keydown', onKeyDown)
  }, [pageLimit, setPage])

  const onWheel = (event: WheelEvent) => {
    const delta = event.shiftKey && event.deltaX === 0 ? event.deltaY : event.deltaX
    if (!delta) return
    const { state, flip } = wheelStep(wheel.current, delta, event.timeStamp)
    wheel.current = state
    if (flip) setPage(clampPage(page + flip, pageLimit))
  }

  const shortcutById = new Map(shortcuts.map((s) => [s.id, s]))
  const widgetById = new Map(widgets.map((w) => [w.id, w]))

  const nameOf = (id: string) => {
    const entry = entries.get(id)
    switch (entry?.kind) {
      case 'search':
        return 'Search bar'
      case 'add':
        return 'Add Shortcut'
      case 'shortcut':
        return shortcutById.get(id)?.title ?? 'Shortcut'
      case 'widget': {
        const widget = widgetById.get(id)
        return widget ? `${WIDGET_DEFS[widget.type].name} widget` : 'Widget'
      }
      default:
        return 'Item'
    }
  }

  /** Where the dragged item would land now: the nearest free spot to its cell on the shown page. */
  const targetOf = (s: DragSession) =>
    landingSpot(s.id, placed.filter((p) => p.id !== s.id), s.span, clampPage(useBoardUI.getState().page, s.maxPage + 1), s.cell, s.mid, grid)

  const moveTo = (cell: Point, mid = false) => {
    const s = session.current
    if (!s || (cell.x === s.cell.x && cell.y === s.cell.y && mid === s.mid)) return
    s.cell = cell
    s.mid = mid
    setDrag({ id: s.id, span: s.span, cell, mid })
  }

  // Held at a side edge, the page flips, and keeps flipping while the pointer stays there.
  const flipAtEdge = () => {
    const s = session.current
    if (!s?.edge) return
    const current = useBoardUI.getState().page
    const next = Math.min(Math.max(current + s.edge, 0), s.maxPage)
    if (next !== current) setPage(next)
    s.edgeTimer = window.setTimeout(flipAtEdge, EDGE_HOLD_MS)
  }

  const holdEdge = (s: DragSession, side: -1 | 0 | 1) => {
    if (side === s.edge) return
    s.edge = side
    clearTimeout(s.edgeTimer)
    if (side) s.edgeTimer = window.setTimeout(flipAtEdge, EDGE_HOLD_MS)
  }

  const onDragStart = ({ active, activatorEvent }: DragStartEvent) => {
    const id = String(active.id)
    const item = placed.find((p) => p.id === id)
    const node = activatorEvent?.target instanceof Element ? activatorEvent.target.closest('.board-item') : null
    if (!item || !node || !element) return
    // Measured as dnd-kit measures the overlay's start, so the two agree to the pixel.
    const rect = getClientRect(node, { ignoreTransform: true })
    const board = element.getBoundingClientRect()
    const span = { w: item.w, h: item.h }
    const mid = Boolean(useLayout.getState().positions[id]?.mid)
    session.current = {
      id,
      span,
      start: { x: rect.left, y: rect.top },
      origin: gridOrigin(board, grid, metrics),
      board,
      startPage: page,
      maxPage: dragPages(id) - 1,
      cell: { x: item.x, y: item.y },
      mid,
      edge: 0,
      edgeTimer: 0,
      announced: '',
    }
    setDrag({ id, span, cell: { x: item.x, y: item.y }, mid })
  }

  const onDragMove = ({ delta, activatorEvent }: DragMoveEvent) => {
    const s = session.current
    if (!s) return
    const left = s.start.x + delta.x - s.origin.x
    moveTo(cellAt(left, s.start.y + delta.y - s.origin.y, metrics), nearMid(left / metrics.pitchX, s.span, grid))
    if (activatorEvent instanceof PointerEvent) holdEdge(s, edgeSide(activatorEvent.clientX + delta.x, s.board))
  }

  const finish = () => {
    const s = session.current
    if (s) clearTimeout(s.edgeTimer)
    session.current = null
    setDrag(null)
    return s
  }

  const onDragEnd = ({ activatorEvent }: DragEndEvent) => {
    if (activatorEvent instanceof PointerEvent) suppressNextClick()
    const s = finish()
    if (!s || !placed.some((p) => p.id === s.id)) return
    const t = targetOf(s)
    setSettling(s.id)
    // The only write a drag makes.
    useLayout.getState().set(s.id, toPlacement(t.page, t.x, t.y, grid, t.mid))
    if (t.page !== useBoardUI.getState().page) setPage(t.page)
    landing.current = { x: s.origin.x + (t.x + (t.half ? 0.5 : 0)) * metrics.pitchX - s.start.x, y: s.origin.y + t.y * metrics.pitchY - s.start.y }
    dropMessage.current = `Moved ${nameOf(s.id)} to ${where(t)}.`
  }

  const onDragCancel = ({ activatorEvent }: DragCancelEvent) => {
    // Cancelled with Escape, the pointer is still down: the click its release makes must not open the link under it.
    if (activatorEvent instanceof PointerEvent) addEventListener('pointerup', suppressNextClick, { capture: true, once: true })
    const s = finish()
    if (!s) return
    setPage(s.startPage)
    landing.current = { x: 0, y: 0 }
  }

  // Arrows step one cell; stepping off a side of the page flips to the next page.
  const keyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
    const next = cellKeyboardCoordinates(metrics)(event, args)
    const s = session.current
    if (!next || !s) return next
    const c = args.currentCoordinates
    const d = { x: Math.round((next.x - c.x) / metrics.pitchX), y: Math.round((next.y - c.y) / metrics.pitchY) }
    const current = useBoardUI.getState().page
    const to = keyboardCell(s.cell, d, s.span, current, s.maxPage, grid)
    if (to.page !== current) setPage(to.page)
    const from = s.cell
    moveTo({ x: to.x, y: to.y })
    return { x: c.x + (to.x - from.x) * metrics.pitchX, y: c.y + (to.y - from.y) * metrics.pitchY }
  }

  const sensors = useSensors(useSensor(BoardPointerSensor), useSensor(BoardKeyboardSensor, { coordinateGetter: keyboardCoordinates }))

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(String(active.id))}.`,
    onDragMove: () => {
      const s = session.current
      if (!s) return
      const text = `${nameOf(s.id)} over ${where(targetOf(s))}.`
      if (text === s.announced) return
      s.announced = text
      return text
    },
    onDragOver: () => undefined,
    onDragEnd: () => dropMessage.current,
    onDragCancel: ({ active }) => `Move cancelled. ${nameOf(String(active.id))} is back where it was.`,
  }

  const dropAnimation: DropAnimation = {
    duration: 300,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    // The end frame is written out rather than built like the start one, so the two never match
    // and a drop in place still plays the set-down instead of being skipped.
    keyframes: ({ transform }) => [
      { transform: CSS.Transform.toString(transform.initial) },
      { transform: `translate3d(${landing.current.x}px, ${landing.current.y}px, 0)` },
    ],
    // Transparent, not hidden, while it lands: keyboard focus returns to the item meanwhile.
    sideEffects: defaultDropAnimationSideEffects({ className: { dragOverlay: 'dropping' }, styles: { active: { opacity: '0' } } }),
  }

  const content = (entry: BoardEntry, describedBy?: string) => {
    switch (entry.kind) {
      case 'search':
        return <SearchItem />
      case 'add':
        return <AddItem describedBy={describedBy} />
      case 'shortcut': {
        const shortcut = shortcutById.get(entry.id)
        return shortcut && <ShortcutItem shortcut={shortcut} describedBy={describedBy} />
      }
      case 'widget': {
        const widget = widgetById.get(entry.id)
        return widget && <WidgetView widget={widget} />
      }
    }
  }

  const overlay = (entry: BoardEntry) => {
    if (entry.kind === 'shortcut') {
      const shortcut = shortcutById.get(entry.id)
      return (
        shortcut && (
          <div className="tile">
            <TileBody shortcut={shortcut} />
          </div>
        )
      )
    }
    if (entry.kind === 'widget') {
      const widget = widgetById.get(entry.id)
      return widget && <WidgetView widget={widget} />
    }
    return content(entry)
  }

  const cell = (p: Placed) => {
    const entry = entries.get(p.id)
    return (
      entry && (
        <DraggableItem
          key={p.id}
          id={p.id}
          label={nameOf(p.id)}
          focusable={entry.kind === 'search' || entry.kind === 'widget'}
          lifted={drag?.id === p.id}
          settling={settling === p.id}
          style={area(p, metrics)}
        >
          {(describedBy) => content(entry, describedBy)}
        </DraggableItem>
      )
    )
  }

  return (
    <DndContext
      sensors={sensors}
      autoScroll={false}
      onDragStart={onDragStart}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable: 'To move an item, press Space to pick it up, use the arrow keys to move it, then press Space again to drop it. Press Escape to cancel.',
        },
      }}
    >
      <section ref={ref} className="board" aria-label="Board" onWheel={onWheel}>
        <m.div className="board-track" animate={{ x: `${-page * 100}%` }} transition={spring.default} initial={false}>
          {Array.from({ length: shownPages }, (_, index) => (
            <ul
              key={index}
              className="board-page"
              data-page={index}
              inert={index !== page}
              style={{
                padding: `${BOARD_MARGIN.top}px ${BOARD_MARGIN.side}px ${BOARD_MARGIN.bottom}px`,
                gridTemplateColumns: `repeat(${grid.cols}, ${metrics.cellW}px)`,
                gridTemplateRows: `repeat(${grid.rows}, ${metrics.cellH}px)`,
                columnGap: metrics.gapX,
                rowGap: metrics.gapY,
              }}
            >
              <AnimatePresence initial={false}>
                {placed.filter((p) => p.page === index).map(cell)}
                {target?.page === index && dragEntry && (
                  <m.li
                    key="board-ghost"
                    aria-hidden
                    className="board-item board-ghost-slot"
                    layout="position"
                    transition={spring.snappy}
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, transition: fade }}
                    style={area(target, metrics)}
                  >
                    <ItemGhost kind={dragEntry.kind} />
                  </m.li>
                )}
              </AnimatePresence>
            </ul>
          ))}
        </m.div>
        {shownPages > 1 && <PageDots pages={shownPages} page={page} onSelect={setPage} />}
      </section>
      {/* Portaled: the board track's transform would otherwise become the overlay's containing block. */}
      {createPortal(
        <DragOverlay
          className="board-item tile-overlay"
          zIndex={60}
          dropAnimation={reduced ? null : dropAnimation}
          transition={(event) => (!reduced && event instanceof KeyboardEvent ? KEYBOARD_STEP : undefined)}
        >
          {dragEntry ? overlay(dragEntry) : null}
        </DragOverlay>,
        document.body,
      )}
    </DndContext>
  )
}
