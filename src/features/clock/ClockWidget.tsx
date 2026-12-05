import { Clock3, Trash2 } from 'lucide-react'
import { forwardRef, type CSSProperties, type HTMLAttributes } from 'react'
import { useSettings } from '../../state/settings'
import { toast, useUI, type MenuEntry } from '../../state/ui'
import { ClockFace, FACES } from './faces'
import { format, useNow } from './time'

/** The clock's id among the shortcut grid's items. */
export const CLOCK_ID = 'clock'

export function removeClock(): void {
  const { update } = useSettings.getState()
  update('clock', { visible: false })
  toast('Clock removed', { action: { label: 'Undo', run: () => update('clock', { visible: true }) } })
}

export function clockMenu(): MenuEntry[] {
  return [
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
  { overlay, className = '', style, ...props },
  ref,
) {
  const clock = useSettings((s) => s.settings.clock)
  const columns = useSettings((s) => s.settings.grid.columns)
  const now = useNow(clock.seconds)
  const { w, h, span } = FACES[clock.style]
  const vars = { '--span-c': Math.min(span[0], columns), '--span-r': span[1], '--fw': w, '--fh': h, ...style } as CSSProperties
  return (
    <div
      ref={ref}
      className={`clock-cell${overlay ? ' is-overlay' : ''} ${className}`}
      style={vars}
      aria-label={`Clock, ${format(now, { hour: 'numeric', minute: '2-digit', hour12: !clock.hour24 })}`}
      {...props}
    >
      <ClockFace style={clock.style} unit="var(--u)" now={now} clock={clock} />
    </div>
  )
})
