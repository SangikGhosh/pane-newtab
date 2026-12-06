import type { CSSProperties } from 'react'
import { format, useNow } from '../../clock/time'
import type { WidgetProps } from '../registry'
import { EventList } from './EventList'
import { eventsOn, firstWeekday, monthMatrix } from './month'
import { useCalendarEvents } from './useCalendarEvents'

const locale = navigator.language

export function CalendarWidget({ size }: WidgetProps<'calendar'>) {
  const now = useNow(false)
  const { connected, events } = useCalendarEvents()
  const first = firstWeekday()
  const year = now.getFullYear()
  const month = now.getMonth()
  const weeks = monthMatrix(year, month, first)

  return (
    <div className="cal" data-size={size} role="group" aria-label={`Calendar, ${format(now, { month: 'long', year: 'numeric' }, locale)}`}>
      {size !== 'small' && (
        <div className="cal-side">
          <div className="cal-accent">{format(now, { weekday: 'long' }, locale)}</div>
          <div className="cal-number">{now.getDate()}</div>
          <EventList events={eventsOn(events, now)} connected={connected} />
        </div>
      )}
      <div className="cal-month">
        <div className="cal-accent">{format(now, { month: 'long' }, locale)}</div>
        <div className="cal-grid" style={{ '--weeks': weeks.length } as CSSProperties}>
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} className="cal-dow" aria-hidden>
              {format(new Date(2023, 0, 1 + first + i), { weekday: 'narrow' }, locale)}
            </span>
          ))}
          {weeks.flat().map((day, i) => {
            if (day === null) return <span key={i} />
            const today = day === now.getDate()
            const busy = eventsOn(events, new Date(year, month, day)).length > 0
            return (
              <span key={i} className="cal-day" data-today={today ? '' : undefined} data-busy={busy ? '' : undefined} aria-current={today ? 'date' : undefined}>
                {day}
              </span>
            )
          })}
        </div>
      </div>
    </div>
  )
}
