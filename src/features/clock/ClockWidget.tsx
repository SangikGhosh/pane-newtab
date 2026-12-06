import { MoveDiagonal2 } from 'lucide-react'
import { forwardRef, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent } from 'react'
import { useSettings, type ClockSize, type ClockStyle } from '../../state/settings'
import { ClockFace, FACES, faceSize, faceSizes, faceSpan } from './faces'
import { format, useNow } from './time'

/** Stand-in until the board supplies its page width. */
export const COLUMNS = 10

const SIZE_LABELS: Record<ClockSize, string> = { small: 'Small', medium: 'Medium', large: 'Large' }

/**
 * The clock as a grid tile: a box covering its cells, with the face scaled to fit it.
 * `overlay` fills the drag overlay, which sits outside the grid and its size variables.
 */
export const ClockCell = forwardRef<
  HTMLDivElement,
  HTMLAttributes<HTMLDivElement> & { overlay?: boolean; clockStyle: ClockStyle; size: ClockSize }
>(function ClockCell({ overlay, clockStyle, size, className = '', style, children, ...props }, ref) {
  const clock = useSettings((s) => s.settings.clock)
  const now = useNow(clock.seconds)
  const { w, h } = FACES[clockStyle]
  const [c, r] = faceSpan(clockStyle, size, COLUMNS)
  const vars = { '--span-c': c, '--span-r': r, '--fw': w, '--fh': h, ...style } as CSSProperties
  return (
    <div
      ref={ref}
      className={`clock-cell${overlay ? ' is-overlay' : ''} ${className}`}
      style={vars}
      aria-label={`Clock, ${format(now, { hour: 'numeric', minute: '2-digit', hour12: !clock.hour24 })}`}
      {...props}
    >
      <ClockFace style={clockStyle} unit="var(--u)" now={now} clock={clock} size={faceSize(clockStyle, size, COLUMNS)} />
      {children}
    </div>
  )
})

/**
 * The corner grip of a clock that comes in more than one size. Dragging it snaps the widget to
 * the size nearest the pointer, as on a home screen; arrow keys step through the sizes.
 */
export function ClockResizeHandle({ style, size, onSize }: { style: ClockStyle; size: ClockSize; onSize: (size: ClockSize) => void }) {
  const columns = COLUMNS
  const sizes = faceSizes(style, columns)
  const current = faceSize(style, size, columns)
  if (sizes.length < 2) return null

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    // Kept from the grid, which would otherwise start moving the widget.
    event.stopPropagation()
    if (event.button !== 0) return
    event.preventDefault()
    const handle = event.currentTarget
    const cell = handle.parentElement!
    const box = cell.getBoundingClientRect()
    const grid = getComputedStyle(cell.closest('.grid') ?? cell)
    const gapX = parseFloat(grid.columnGap) || 0
    const gapY = parseFloat(grid.rowGap) || 0
    const [c, r] = faceSpan(style, current, columns)
    const cellW = (box.width - (c - 1) * gapX) / c
    const cellH = (box.height - (r - 1) * gapY) / r
    // How far a size's corner is from the pointer, in cells, measured from where the widget began.
    const distance = (size: ClockSize, x: number, y: number) => {
      const [sc, sr] = faceSpan(style, size, columns)
      return Math.abs(x - box.left - (sc * cellW + (sc - 1) * gapX)) / cellW + Math.abs(y - box.top - (sr * cellH + (sr - 1) * gapY)) / cellH
    }
    let shown = current
    const move = (e: globalThis.PointerEvent) => {
      const nearest = sizes.reduce((best, size) => (distance(size, e.clientX, e.clientY) < distance(best, e.clientX, e.clientY) ? size : best))
      if (nearest === shown) return
      shown = nearest
      onSize(nearest)
    }
    const end = () => {
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', end)
      handle.removeEventListener('pointercancel', end)
      delete handle.dataset.active
    }
    handle.setPointerCapture(event.pointerId)
    handle.dataset.active = ''
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', end)
    handle.addEventListener('pointercancel', end)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    // Enter and Space would pick the widget up to move it.
    event.stopPropagation()
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const next = sizes[sizes.indexOf(current) + step]
    if (next) onSize(next)
  }

  return (
    <button
      type="button"
      className="clock-resize"
      aria-label={`Resize clock, ${SIZE_LABELS[current]}`}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
    >
      <MoveDiagonal2 size={12} strokeWidth={2.4} aria-hidden />
    </button>
  )
}
