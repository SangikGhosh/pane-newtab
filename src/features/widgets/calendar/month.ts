export interface CalEvent {
  id: string
  title: string
  start: Date
  end: Date
  allDay: boolean
  color?: string
}

/** The weekday a week starts on (0 Sunday, 1 Monday, 6 Saturday). */
export function firstWeekday(locale = navigator.language): 0 | 1 | 6 {
  const intl = new Intl.Locale(locale) as Intl.Locale & { weekInfo?: { firstDay: number }; getWeekInfo?: () => { firstDay: number } }
  const firstDay = (intl.getWeekInfo?.() ?? intl.weekInfo)?.firstDay
  if (firstDay === undefined) return intl.maximize().region === 'US' ? 0 : 1
  return firstDay === 7 ? 0 : firstDay === 6 ? 6 : 1
}

/** The weeks of a month as day numbers, with null for the days of the neighbouring months. */
export function monthMatrix(year: number, month: number, firstDay: number): (number | null)[][] {
  const lead = (new Date(year, month, 1).getDay() - firstDay + 7) % 7
  const days = new Date(year, month + 1, 0).getDate()
  const cells = [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7))
}

/** The events that touch a day, all-day ones first, then by start. An end at midnight does not reach the next day. */
export function eventsOn(events: CalEvent[], day: Date): CalEvent[] {
  const from = new Date(day.getFullYear(), day.getMonth(), day.getDate())
  const to = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)
  return events
    .filter((e) => e.start < to && (e.end > from || (e.end.getTime() === e.start.getTime() && e.start >= from)))
    .sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start.getTime() - b.start.getTime())
}
