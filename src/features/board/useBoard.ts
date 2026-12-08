import { useCallback, useEffect, useMemo, useState } from 'react'
import { useBoardUI } from '../../state/board'
import { ADD_ID, SEARCH_ID, useLayout } from '../../state/layout'
import { useSettings, type Settings } from '../../state/settings'
import { useShortcuts, type Shortcut } from '../../state/shortcuts'
import { useWidgets } from '../../state/widgets'
import { widgetSpan, type Widget } from '../widgets/defs'
import { boardMetrics, pageGrid, searchSpan, type Metrics } from './geometry'
import { pageCount, resolveLayout, toPlacement, type BoardItem, type PageGrid, type Placed, type Placement, type Span } from './layout'

export interface BoardEntry {
  id: string
  kind: 'search' | 'add' | 'shortcut' | 'widget'
  span: Span
}

const CELL: Span = { w: 1, h: 1 }

export function boardEntries(
  s: { settings: Pick<Settings, 'search'>; shortcuts: Shortcut[]; widgets: Widget[] },
  m: Metrics,
  grid: PageGrid,
): BoardEntry[] {
  const entries: BoardEntry[] = []
  if (s.settings.search.visible) entries.push({ id: SEARCH_ID, kind: 'search', span: searchSpan(s.settings.search, m, grid) })
  for (const widget of s.widgets) entries.push({ id: widget.id, kind: 'widget', span: widgetSpan(widget, grid.cols) })
  for (const shortcut of s.shortcuts) entries.push({ id: shortcut.id, kind: 'shortcut', span: CELL })
  entries.push({ id: ADD_ID, kind: 'add', span: CELL })
  return entries
}

export const toItem = (e: BoardEntry, saved: Placement | undefined): BoardItem => ({ id: e.id, span: e.span, saved, centered: e.kind === 'search' })

export function clampPage(page: number, count: number): number {
  return Math.min(Math.max(page, 0), count - 1)
}

export const WHEEL_THRESHOLD = 60
const WHEEL_COOLDOWN_MS = 450
const WHEEL_PAUSE_MS = 200

export interface WheelState {
  delta: number
  last: number
  flipped: boolean
  lockedUntil: number
}

export const initialWheel: WheelState = { delta: 0, last: -Infinity, flipped: false, lockedUntil: 0 }

/** A swipe flips at most one page: trackpad momentum keeps the same gesture alive until the wheel pauses. */
export function wheelStep(state: WheelState, delta: number, time: number): { state: WheelState; flip: -1 | 0 | 1 } {
  const fresh = time - state.last > WHEEL_PAUSE_MS
  const next = { ...state, last: time, delta: fresh ? 0 : state.delta, flipped: fresh ? false : state.flipped }
  if (next.flipped || time < next.lockedUntil) return { state: next, flip: 0 }
  next.delta += delta
  if (Math.abs(next.delta) < WHEEL_THRESHOLD) return { state: next, flip: 0 }
  return { state: { ...next, delta: 0, flipped: true, lockedUntil: time + WHEEL_COOLDOWN_MS }, flip: next.delta > 0 ? 1 : -1 }
}

export function useBoard() {
  const search = useSettings((s) => s.settings.search)
  const gridSettings = useSettings((s) => s.settings.grid)
  const shortcuts = useShortcuts((s) => s.shortcuts)
  const widgets = useWidgets((s) => s.widgets)
  const positions = useLayout((s) => s.positions)
  const [viewport, setViewport] = useState({ width: innerWidth, height: innerHeight })
  const [element, setElement] = useState<HTMLElement | null>(null)
  const ref = useCallback((node: HTMLElement | null) => setElement(node), [])

  useEffect(() => {
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      // A hidden board measures 0×0; keeping the last size spares every item a reshuffle onto a 1×1 grid.
      if (entry?.contentRect.width && entry.contentRect.height) setViewport({ width: entry.contentRect.width, height: entry.contentRect.height })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [element])

  const metrics = useMemo(() => boardMetrics(gridSettings), [gridSettings])
  const { cols, rows } = pageGrid(viewport, metrics)
  // Only a change of whole cells is a new grid; resizing within a cell recomputes nothing.
  const grid: PageGrid = useMemo(() => ({ cols, rows }), [cols, rows])
  const entries = useMemo(
    () => new Map(boardEntries({ settings: { search }, shortcuts, widgets }, metrics, grid).map((e) => [e.id, e])),
    [search, shortcuts, widgets, metrics, grid],
  )
  const placed: Placed[] = useMemo(
    () => resolveLayout([...entries.values()].map((e): BoardItem => toItem(e, positions[e.id])), grid),
    [entries, positions, grid],
  )

  // The one write outside drops and adds: an item that has never had a position keeps the spot it was first given.
  useEffect(() => {
    const fresh = placed.filter((p) => !positions[p.id])
    if (fresh.length === 0) return
    useLayout.getState().setMany(Object.fromEntries(fresh.map((p) => [p.id, toPlacement(p.page, p.x, p.y, grid)])))
  }, [placed, positions, grid])

  useEffect(() => {
    useBoardUI.getState().publish({ grid, placed, view: element ? { element, metrics } : null })
  }, [grid, placed, element, metrics])

  return { ref, element, grid, metrics, placed, pages: pageCount(placed), entries }
}
