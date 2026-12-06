import {
  KeyboardSensor,
  PointerSensor,
  type Activator,
  type KeyboardCoordinateGetter,
  type KeyboardSensorOptions,
  type PointerSensorOptions,
  type PointerSensorProps,
} from '@dnd-kit/core'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import { BOARD_MARGIN, type Metrics } from './geometry'
import type { PageGrid, Span } from './layout'

/** How close to the board's left or right edge the pointer must be held to flip the page. */
export const EDGE_ZONE_PX = 40
export const EDGE_HOLD_MS = 600

/** Text fields, editable content and `[data-no-drag]` areas keep their own pointer and keys. */
export function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as (Element & { isContentEditable?: boolean }) | null
  if (!el || typeof el.closest !== 'function') return false
  return /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || !!el.isContentEditable || el.closest('[data-no-drag]') !== null
}

export class BoardPointerSensor extends PointerSensor {
  constructor(props: PointerSensorProps) {
    super({ ...props, options: { activationConstraint: { distance: 6 }, ...props.options } })
  }

  static activators = [
    {
      eventName: 'onPointerDown' as const,
      handler: (event: ReactPointerEvent, options: PointerSensorOptions) =>
        !isEditableTarget(event.target) && PointerSensor.activators[0]!.handler(event, options),
    },
  ]
}

const keyboardStart: Activator<KeyboardSensorOptions>['handler'] = (event, options, context) =>
  (event as ReactKeyboardEvent).nativeEvent.code === 'Space' &&
  !isEditableTarget(event.target) &&
  !!KeyboardSensor.activators[0]!.handler(event, options, context)

/** Space picks an item up (Enter still opens a link); Space or Enter drops it, Escape cancels. */
export class BoardKeyboardSensor extends KeyboardSensor {
  static activators = [{ eventName: 'onKeyDown' as const, handler: keyboardStart }]
}

const ARROWS: Record<string, { x: number; y: number }> = {
  ArrowRight: { x: 1, y: 0 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowDown: { x: 0, y: 1 },
  ArrowUp: { x: 0, y: -1 },
}

export function cellKeyboardCoordinates(m: Metrics): KeyboardCoordinateGetter {
  return (event, { currentCoordinates: c }) => {
    const d = ARROWS[event.code]
    return d && { x: c.x + d.x * m.pitchX, y: c.y + d.y * m.pitchY }
  }
}

/**
 * Where a keyboard step takes an item: it stays on the page, except that stepping across a side
 * edge flips to the neighbouring page (up to `maxPage`) and enters at the near side.
 */
export function keyboardCell(
  cell: { x: number; y: number },
  d: { x: number; y: number },
  span: Span,
  page: number,
  maxPage: number,
  grid: PageGrid,
): { page: number; x: number; y: number } {
  const maxX = grid.cols - span.w
  const y = Math.min(Math.max(cell.y + d.y, 0), grid.rows - span.h)
  const x = cell.x + d.x
  if (d.x < 0 && x < 0 && page > 0) return { page: page - 1, x: maxX, y }
  if (d.x > 0 && x > maxX && page < maxPage) return { page: page + 1, x: 0, y }
  return { page, x: Math.min(Math.max(x, 0), maxX), y }
}

export function edgeSide(x: number, board: { left: number; right: number }): -1 | 0 | 1 {
  if (x < board.left + EDGE_ZONE_PX) return -1
  if (x > board.right - EDGE_ZONE_PX) return 1
  return 0
}

/** Top-left of the page grid on screen: pages centre their grid inside the board's margins. */
export function gridOrigin(
  board: { left: number; top: number; width: number; height: number },
  grid: PageGrid,
  m: Metrics,
): { x: number; y: number } {
  const gridW = grid.cols * m.cellW + (grid.cols - 1) * m.gapX
  const gridH = grid.rows * m.cellH + (grid.rows - 1) * m.gapY
  return {
    x: board.left + BOARD_MARGIN.side + (board.width - BOARD_MARGIN.side * 2 - gridW) / 2,
    y: board.top + BOARD_MARGIN.top + (board.height - BOARD_MARGIN.top - BOARD_MARGIN.bottom - gridH) / 2,
  }
}

/** The cell of the page grid under a screen point, nearest cell when it lies in a margin or gap. */
export function cellUnder(
  point: { x: number; y: number },
  board: { left: number; top: number; width: number; height: number },
  grid: PageGrid,
  m: Metrics,
): { x: number; y: number } {
  const o = gridOrigin(board, grid, m)
  const clamp = (value: number, count: number) => Math.min(Math.max(Math.floor(value), 0), count - 1)
  return { x: clamp((point.x - o.x) / m.pitchX, grid.cols), y: clamp((point.y - o.y) / m.pitchY, grid.rows) }
}

/** The click that ends a pointer drag must not open the link or press the button under it. */
export function suppressNextClick(): void {
  const swallow = (event: Event) => {
    event.preventDefault()
    event.stopPropagation()
  }
  addEventListener('click', swallow, { capture: true, once: true })
  setTimeout(() => removeEventListener('click', swallow, { capture: true }), 0)
}
