import { format, useNow } from '../../clock/time'
import type { WidgetProps } from '../registry'
import { countdown } from './countdown'

const locale = navigator.language
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export function CountdownWidget({ widget, size }: WidgetProps<'countdown'>) {
  const now = useNow(false)
  const { title, date, time } = widget.config
  const result = countdown({ date, time }, now)

  const big = result.kind === 'today' && result.hours === undefined ? 'Today' : String(result.hours ?? result.days)
  const unit =
    result.hours !== undefined
      ? result.hours === 1 ? 'hour left' : 'hours left'
      : result.kind === 'future'
        ? result.days === 1 ? 'day' : 'days'
        : result.kind === 'past'
          ? `${result.days === 1 ? 'day' : 'days'} ago`
          : ''
  const spoken =
    result.hours !== undefined ? `${plural(result.hours, 'hour')} left` : result.kind === 'today' ? 'Today' : `${plural(result.days, 'day')}${result.kind === 'past' ? ' ago' : ''}`
  const when = format(new Date(`${date}T00:00`), { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }, locale)

  return (
    <div className="cd" data-size={size} role="group" aria-label={`${title}: ${spoken}`}>
      <div className="cd-number" aria-hidden>
        <span className="cd-big" data-word={big === 'Today' ? '' : undefined}>
          {big}
        </span>
        {unit && <span className="cd-unit">{unit}</span>}
      </div>
      <div className="cd-text" aria-hidden>
        <div className="cd-title">{title}</div>
        {size !== 'small' && <div className="cd-date">{when}{time && `, ${time}`}</div>}
      </div>
    </div>
  )
}
