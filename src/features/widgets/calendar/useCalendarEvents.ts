import type { CalEvent } from './month'

export function useCalendarEvents(): { connected: boolean; events: CalEvent[] } {
  return { connected: false, events: [] }
}
