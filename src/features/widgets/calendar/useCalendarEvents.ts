import { useMemo } from 'react'
import { useRemote } from '../../../lib/remote'
import { connect, fetchMonth, useGcal } from './google'
import type { CalEvent } from './month'

const MAX_AGE_MS = 10 * 60_000

/** A preview shows the calendar as not connected, so opening the gallery starts no sign-in or load. */
export function useCalendarEvents(preview?: boolean): { connected: boolean; events: CalEvent[]; error: string | null; reconnect(): void } {
  const gcal = useGcal()
  const connected = !preview && (gcal?.connected ?? false)
  const reconnecting = gcal?.reconnect ?? false
  const today = new Date()
  const year = today.getFullYear()
  const month = today.getMonth()
  const key = connected ? `gcal:${year}-${String(month + 1).padStart(2, '0')}` : null
  // useRemote reloads when its age changes, so signing in again refreshes the events at once instead of after the failure backoff.
  const { data, error } = useRemote(key, reconnecting ? MAX_AGE_MS - 1 : MAX_AGE_MS, () => fetchMonth(year, month))
  const events = useMemo(() => (data ?? []).map((e) => ({ ...e, start: new Date(e.start), end: new Date(e.end) })), [data])
  return { connected, events, error: reconnecting ? 'reconnect' : error, reconnect: () => void connect().catch(() => undefined) }
}
