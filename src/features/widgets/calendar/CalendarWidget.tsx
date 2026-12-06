import type { CSSProperties } from 'react'
import { format, useNow } from '../../clock/time'
import type { WidgetProps } from '../registry'
import { EventList } from './EventList'
import { eventsOn, firstWeekday, monthMatrix } from './month'
import { useCalendarEvents } from './useCalendarEvents'

const locale = navigator.language

export function CalendarWidget({ size, preview }: WidgetProps<'calendar'>) {
  const now = useNow(false)
  const { connected, events, error, reconnect } = useCalendarEvents(preview)
  const first = firstWeekday()
  const year = now.getFullYear()
  const month = now.getMonth()
  const weeks = monthMatrix(year, month, first)
  const dateLabel = (date: Date) => format(date, { weekday: 'long', day: 'numeric', month: 'long' }, locale)

  return (
    <div className="cal" data-size={size} role="group" aria-label={`Calendar, ${format(now, { month: 'long', year: 'numeric' }, locale)}, today is ${dateLabel(now)}`}>
      {size !== 'small' && (
        <div className="cal-side" aria-label={dateLabel(now)} role="group">
          <div className="cal-accent" aria-hidden>
            {format(now, { weekday: 'long' }, locale)}
          </div>
          <div className="cal-number" aria-hidden>
            {now.getDate()}
          </div>
          <EventList events={eventsOn(events, now)} connected={connected} reconnect={error === 'reconnect' ? reconnect : undefined} />
        </div>
      )}
      <div className="cal-month">
        <div className="cal-accent">{format(now, { month: 'long' }, locale)}</div>
        <div className="cal-grid" role="grid" style={{ '--weeks': weeks.length } as CSSProperties}>
          <div className="cal-row" role="row">
            {Array.from({ length: 7 }, (_, i) => {
              const weekday = new Date(2023, 0, 1 + first + i)
              return (
                <span key={i} className="cal-dow" role="columnheader">
                  <span aria-hidden>{format(weekday, { weekday: 'narrow' }, locale)}</span>
                  <span className="sr-only">{format(weekday, { weekday: 'long' }, locale)}</span>
                </span>
              )
            })}
          </div>
          {weeks.map((week, w) => (
            <div key={w} className="cal-row" role="row">
              {week.map((day, i) => {
                if (day === null) return <span key={i} role="gridcell" />
                const date = new Date(year, month, day)
                const today = day === now.getDate()
                const busy = eventsOn(events, date).length > 0
                const label = `${today ? 'Today, ' : ''}${dateLabel(date)}${busy ? ', has events' : ''}`
                return (
                  <span key={i} role="gridcell" className="cal-day" data-today={today ? '' : undefined} data-busy={busy ? '' : undefined} aria-current={today ? 'date' : undefined} aria-label={label}>
                    {day}
                  </span>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
