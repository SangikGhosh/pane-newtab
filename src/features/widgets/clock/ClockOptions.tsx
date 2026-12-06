import { CLOCK_STYLES } from '../../../state/settings'
import { useSettings } from '../../../state/settings'
import { ClockFace, FACES } from '../../clock/faces'
import { useNow } from '../../clock/time'
import { configureWidget } from '../actions'
import type { WidgetProps } from '../registry'

export function ClockOptions({ widget }: WidgetProps<'clock'>) {
  const clock = useSettings((s) => s.settings.clock)
  const now = useNow(clock.seconds)
  return (
    <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Clock style">
      {CLOCK_STYLES.map((style) => {
        const { name, w, h } = FACES[style]
        return (
          <button
            key={style}
            type="button"
            className="clock-option"
            aria-pressed={widget.config.style === style}
            onClick={() => configureWidget(widget.id, { style })}
          >
            <span className="grid h-[64px] place-items-center">
              <ClockFace style={style} unit={`${Math.min(44, 84 / w, 60 / h)}px`} now={now} clock={clock} preview />
            </span>
            {name}
          </button>
        )
      })}
    </div>
  )
}
