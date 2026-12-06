import type { CSSProperties } from 'react'
import { format } from '../../clock/time'
import type { CalEvent } from './month'

const MAX_SHOWN = 2

/** A day's events as colour bar, title and start time; an empty day says so only when there is a calendar to be empty. */
export function EventList({ events, connected, empty = 'No events today', reconnect }: { events: CalEvent[]; connected: boolean; empty?: string; reconnect?: () => void }) {
  if (!connected) return null
  return (
    <>
      {events.length ? (
        <ul className="cal-events">
          {events.slice(0, reconnect ? 1 : MAX_SHOWN).map((e) => (
            <li key={e.id} style={e.color ? ({ '--event': e.color } as CSSProperties) : undefined}>
              <span className="cal-event-title">{e.title}</span>
              <span className="cal-event-time">{e.allDay ? 'All day' : format(e.start, { hour: 'numeric', minute: '2-digit' }, navigator.language)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="cal-empty">{empty}</div>
      )}
      {reconnect && (
        <button type="button" className="btn btn-quiet" data-no-drag onClick={reconnect}>
          Reconnect
        </button>
      )}
    </>
  )
}
