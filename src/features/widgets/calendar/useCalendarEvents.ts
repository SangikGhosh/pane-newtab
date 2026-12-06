import { useMemo } from 'react'
import { useRemote } from '../../../lib/remote'
import { connect, fetchMonth, useGcal } from './google'
import type { CalEvent } from './month'

const MAX_AGE_MS = 10 * 60_000

export function useCalendarEvents(): { connected: boolean; events: CalEvent[]; error: string | null; reconnect(): void } {
  const connected = useGcal()?.connected ?? false
  const today = new Date()
  const year = today.getFullYear()
  const month = today.getMonth()
  const key = connected ? `gcal:${year}-${String(month + 1).padStart(2, '0')}` : null
  const { data, error } = useRemote(key, MAX_AGE_MS, () => fetchMonth(year, month))
  const events = useMemo(() => (data ?? []).map((e) => ({ ...e, start: new Date(e.start), end: new Date(e.end) })), [data])
  return { connected, events, error, reconnect: () => void connect().catch(() => undefined) }
}
