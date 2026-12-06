import type { CSSProperties } from 'react'
import { useBoardUI } from '../../../state/board'
import { useSettings } from '../../../state/settings'
import { ClockFace, FACES, faceSize } from '../../clock/faces'
import { format, useNow } from '../../clock/time'
import type { WidgetProps } from '../registry'

/** The face scales to the largest size that fits the widget's cells; the frame paints no glass behind it. */
export function ClockWidget({ widget, size, preview }: WidgetProps<'clock'>) {
  const clock = useSettings((s) => s.settings.clock)
  const columns = useBoardUI((s) => s.grid.cols)
  const now = useNow(clock.seconds)
  const { style } = widget.config
  const { w, h } = FACES[style]
  return (
    <div
      className="clock-cell"
      style={{ '--fw': w, '--fh': h } as CSSProperties}
      aria-label={`Clock, ${format(now, { hour: 'numeric', minute: '2-digit', hour12: !clock.hour24 })}`}
    >
      <ClockFace style={style} unit="var(--u)" now={now} clock={clock} preview={preview} size={faceSize(style, size, columns)} />
    </div>
  )
}
