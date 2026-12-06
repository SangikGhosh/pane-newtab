import { useEffect, useRef, useState } from 'react'
import { storageGet, storageSet } from './storage'

export const RETRY_MIN_MS = 60_000
const RETRY_MAX_MS = 15 * 60_000

interface Entry<T> {
  data: T
  at: number
}

const cacheKey = (key: string) => `cache:${key}`

async function readCache<T>(key: string): Promise<Entry<T> | null> {
  const entry = (await storageGet([cacheKey(key)]))[cacheKey(key)] as Entry<T> | undefined
  return entry && typeof entry.at === 'number' ? entry : null
}

/** Cached data while it is younger than `maxAgeMs`; otherwise a fresh load, falling back to the old data if that fails. */
export async function cached<T>(
  key: string,
  maxAgeMs: number,
  load: () => Promise<T>,
  now = Date.now(),
): Promise<{ data: T; at: number; stale: boolean }> {
  const entry = await readCache<T>(key)
  if (entry && now - entry.at < maxAgeMs) return { ...entry, stale: false }
  try {
    const data = await load()
    await storageSet({ [cacheKey(key)]: { data, at: now } })
    return { data, at: now, stale: false }
  } catch (error) {
    if (entry) return { ...entry, stale: true }
    throw error
  }
}

/** Wait after the given number of failures in a row: a minute, doubling, up to fifteen. */
export const nextRetry = (failures: number): number =>
  Math.min(RETRY_MAX_MS, RETRY_MIN_MS * 2 ** Math.max(0, failures - 1))

/**
 * Shows the cache at once, then keeps the data fresh while the tab is visible.
 * A `null` key does nothing, for previews.
 */
export function useRemote<T>(key: string | null, maxAgeMs: number, load: () => Promise<T>) {
  const [state, setState] = useState<{ data: T | null; error: string | null; loading: boolean; at: number | null }>({
    data: null,
    error: null,
    loading: key !== null,
    at: null,
  })
  const loadRef = useRef(load)
  loadRef.current = load

  useEffect(() => {
    if (key === null) return
    let cancelled = false
    let failures = 0
    let timer = 0

    const refresh = async () => {
      window.clearTimeout(timer)
      if (document.hidden) return
      setState((s) => ({ ...s, loading: true }))
      let wait: number
      try {
        const result = await cached(key, maxAgeMs, () => loadRef.current())
        if (cancelled) return
        failures = result.stale ? failures + 1 : 0
        setState({ data: result.data, at: result.at, error: result.stale ? 'Could not refresh' : null, loading: false })
        wait = result.stale ? nextRetry(failures) : Math.max(1000, result.at + maxAgeMs - Date.now())
      } catch (error) {
        if (cancelled) return
        failures += 1
        setState((s) => ({ ...s, error: error instanceof Error ? error.message : 'Could not load', loading: false }))
        wait = nextRetry(failures)
      }
      timer = window.setTimeout(refresh, wait)
    }

    setState({ data: null, error: null, loading: true, at: null })
    void readCache<T>(key).then((entry) => {
      if (entry && !cancelled) setState((s) => (s.data === null ? { ...s, data: entry.data, at: entry.at } : s))
    })
    void refresh()
    const onVisible = () => !document.hidden && void refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [key, maxAgeMs])

  return state
}
