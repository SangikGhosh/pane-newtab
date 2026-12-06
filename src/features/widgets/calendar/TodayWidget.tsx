import { format, useNow } from '../../clock/time'
import type { WidgetProps } from '../registry'
import { EventList } from './EventList'
import { eventsOn } from './month'
import { useCalendarEvents } from './useCalendarEvents'

const locale = navigator.language

export function TodayWidget({ size, preview }: WidgetProps<'today'>) {
  const now = useNow(false)
  const { connected, events, error, reconnect } = useCalendarEvents(preview)
  const today = eventsOn(events, now)
  const upNext = today.filter((e) => e.allDay || e.end > now)

  return (
    <div className="cal today" data-size={size} role="group" aria-label={format(now, { weekday: 'long', day: 'numeric', month: 'long' }, locale)}>
      <div className="cal-side" aria-hidden>
        <div className="cal-accent">{format(now, { weekday: 'long' }, locale)}</div>
        <div className="cal-number">{now.getDate()}</div>
      </div>
      {size !== 'small' && (
        <div className="cal-month">
          <div className="cal-heading">{connected ? 'Up Next' : format(now, { month: 'long', year: 'numeric' }, locale)}</div>
          <EventList events={upNext} connected={connected} empty={today.length ? 'No more events today' : undefined} reconnect={error === 'reconnect' ? reconnect : undefined} />
        </div>
      )}
    </div>
  )
}
