import { Clock3, MoveDiagonal2, Trash2 } from 'lucide-react'
import { forwardRef, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent } from 'react'
import { useSettings, type ClockSize } from '../../state/settings'
import { toast, useUI, type MenuEntry } from '../../state/ui'
import { ClockFace, FACES, faceSize, faceSizes, faceSpan } from './faces'
import { format, useNow } from './time'

/** The clock's id among the shortcut grid's items. */
export const CLOCK_ID = 'clock'

export function removeClock(): void {
  const { update } = useSettings.getState()
  update('clock', { visible: false })
  toast('Clock removed', { action: { label: 'Undo', run: () => update('clock', { visible: true }) } })
}

const SIZE_LABELS: Record<ClockSize, string> = { small: 'Small', medium: 'Medium', large: 'Large' }

export function setClockSize(size: ClockSize): void {
  useSettings.getState().update('clock', { size })
}

/** The sizes the current face comes in, as on macOS: Small, Medium, Large. */
function sizeEntries(): MenuEntry[] {
  const { clock, grid } = useSettings.getState().settings
  const sizes = faceSizes(clock.style, grid.columns)
  if (sizes.length < 2) return []
  const current = faceSize(clock.style, clock.size, grid.columns)
  return [...sizes.map((size) => ({ label: SIZE_LABELS[size], checked: size === current, onSelect: () => setClockSize(size) })), 'separator' as const]
}

export function clockMenu(): MenuEntry[] {
  return [
    ...sizeEntries(),
    { label: 'Clock Settings…', icon: Clock3, onSelect: () => useUI.getState().openSettings('clock') },
    'separator',
    { label: 'Remove Clock', icon: Trash2, danger: true, onSelect: removeClock },
  ]
}

/**
 * The clock as a grid tile: a box covering its cells, with the face scaled to fit it.
 * `overlay` fills the drag overlay, which sits outside the grid and its size variables.
 */
export const ClockCell = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement> & { overlay?: boolean }>(function ClockCell(
  { overlay, className = '', style, children, ...props },
  ref,
) {
  const clock = useSettings((s) => s.settings.clock)
  const columns = useSettings((s) => s.settings.grid.columns)
  const now = useNow(clock.seconds)
  const { w, h } = FACES[clock.style]
  const [c, r] = faceSpan(clock.style, clock.size, columns)
  const vars = { '--span-c': c, '--span-r': r, '--fw': w, '--fh': h, ...style } as CSSProperties
  return (
    <div
      ref={ref}
      className={`clock-cell${overlay ? ' is-overlay' : ''} ${className}`}
      style={vars}
      aria-label={`Clock, ${format(now, { hour: 'numeric', minute: '2-digit', hour12: !clock.hour24 })}`}
      {...props}
    >
      <ClockFace style={clock.style} unit="var(--u)" now={now} clock={clock} size={faceSize(clock.style, clock.size, columns)} />
      {children}
    </div>
  )
})

/**
 * The corner grip of a clock that comes in more than one size. Dragging it snaps the widget to
 * the size nearest the pointer, as on a home screen; arrow keys step through the sizes.
 */
export function ClockResizeHandle() {
  const style = useSettings((s) => s.settings.clock.style)
  const chosen = useSettings((s) => s.settings.clock.size)
  const columns = useSettings((s) => s.settings.grid.columns)
  const sizes = faceSizes(style, columns)
  const current = faceSize(style, chosen, columns)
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
      setClockSize(nearest)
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
    if (next) setClockSize(next)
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
