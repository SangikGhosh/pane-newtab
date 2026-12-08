import type { CSSProperties } from 'react'
import { format, useNow } from '../../clock/time'
import type { WidgetProps } from '../registry'
import { firstWeekday, monthMatrix } from './month'

const locale = navigator.language

const dateLabel = (date: Date) => format(date, { weekday: 'long', day: 'numeric', month: 'long' }, locale)

/** This month with today marked; Medium adds next month beside it, Large shows this month larger. */
export function CalendarWidget({ size }: WidgetProps<'calendar'>) {
  const now = useNow(false)
  const first = firstWeekday()
  const months = (size === 'medium' ? [0, 1] : [0]).map((offset) => {
    const shown = new Date(now.getFullYear(), now.getMonth() + offset, 1)
    return { shown, weeks: monthMatrix(shown.getFullYear(), shown.getMonth(), first) }
  })
  // Months side by side share a row count, so their days line up.
  const rows = Math.max(...months.map((m) => m.weeks.length))
  return (
    <div className="cal" data-size={size} role="group" aria-label={`Calendar, ${format(now, { month: 'long', year: 'numeric' }, locale)}, today is ${dateLabel(now)}`}>
      {months.map(({ shown, weeks }) => (
        <Month key={shown.getMonth()} shown={shown} weeks={weeks} rows={rows} first={first} now={now} />
      ))}
    </div>
  )
}

function Month({ shown, weeks, rows, first, now }: { shown: Date; weeks: (number | null)[][]; rows: number; first: number; now: Date }) {
  const year = shown.getFullYear()
  const month = shown.getMonth()
  const thisMonth = year === now.getFullYear() && month === now.getMonth()
  return (
    <div className="cal-month">
      <div className="cal-accent" data-muted={thisMonth ? undefined : ''}>
        {format(shown, { month: 'long' }, locale)}
      </div>
      <div className="cal-grid" role="grid" aria-label={format(shown, { month: 'long', year: 'numeric' }, locale)} style={{ '--weeks': rows } as CSSProperties}>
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
              const today = thisMonth && day === now.getDate()
              return (
                <span key={i} role="gridcell" className="cal-day" data-today={today ? '' : undefined} aria-current={today ? 'date' : undefined} aria-label={`${today ? 'Today, ' : ''}${dateLabel(new Date(year, month, day))}`}>
                  {day}
                </span>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
