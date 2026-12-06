export interface CountdownResult {
  kind: 'future' | 'today' | 'past'
  days: number
  hours?: number
}

const DAY = 86_400_000
const HOUR = 3_600_000

/** Local calendar date as a UTC day number, so a daylight-saving change cannot shift the count. */
const dayNumber = (year: number, month: number, day: number) => Date.UTC(year, month, day) / DAY

/** Days are counted between calendar dates in the local time zone; a target time adds hours for the last day. */
export function countdown(target: { date: string; time: string }, now: Date): CountdownResult {
  const [year = 0, month = 1, day = 1] = target.date.split('-').map(Number)
  const days = dayNumber(year, month - 1, day) - dayNumber(now.getFullYear(), now.getMonth(), now.getDate())

  if (target.time) {
    const [hour = 0, minute = 0] = target.time.split(':').map(Number)
    const left = new Date(year, month - 1, day, hour, minute).getTime() - now.getTime()
    if (left > 0 && left < DAY) return { kind: 'today', days: 0, hours: Math.ceil(left / HOUR) }
  }
  if (days > 0) return { kind: 'future', days }
  if (days < 0) return { kind: 'past', days: -days }
  return { kind: 'today', days: 0 }
}
