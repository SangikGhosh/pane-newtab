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

interface Failure {
  at: number
  failures: number
}

const failKey = (key: string) => `cache:${key}:failed`

/** Wait after the given number of failures in a row: a minute, doubling, up to fifteen. */
export const nextRetry = (failures: number): number =>
  Math.min(RETRY_MAX_MS, RETRY_MIN_MS * 2 ** Math.max(0, failures - 1))

async function readFailure(key: string): Promise<Failure | null> {
  const value = (await storageGet([failKey(key)]))[failKey(key)] as Failure | null | undefined
  return value && typeof value.at === 'number' && typeof value.failures === 'number' ? value : null
}

/**
 * Cached data while it is younger than `maxAgeMs`; otherwise a fresh load, falling back to the old data if that fails.
 * Failures are stored with the cache, so no tab loads again before the backoff has passed.
 */
export async function cached<T>(
  key: string,
  maxAgeMs: number,
  load: () => Promise<T>,
  now = Date.now(),
): Promise<{ data: T; at: number; stale: boolean }> {
  const entry = await readCache<T>(key)
  if (entry && now - entry.at < maxAgeMs) return { ...entry, stale: false }
  const failure = await readFailure(key)
  if (failure && now < failure.at + nextRetry(failure.failures)) {
    if (entry) return { ...entry, stale: true }
    throw new Error('Could not load')
  }
  try {
    const data = await load()
    await storageSet({ [cacheKey(key)]: { data, at: now }, [failKey(key)]: null })
    return { data, at: now, stale: false }
  } catch (error) {
    await storageSet({ [failKey(key)]: { at: now, failures: (failure?.failures ?? 0) + 1 } })
    if (entry) return { ...entry, stale: true }
    throw error
  }
}

/**
 * Shows the cache at once, then keeps the data fresh while the tab is visible.
 * A `null` key loads nothing and clears the data of an earlier key, for previews and disconnected sources.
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
    if (key === null) {
      setState((s) => (s.data === null && s.error === null && !s.loading ? s : { data: null, error: null, loading: false, at: null }))
      return
    }
    let cancelled = false
    let failures = 0
    let timer = 0
    let retryAt = 0

    const refresh = async () => {
      if (cancelled) return
      window.clearTimeout(timer)
      if (document.hidden) return
      setState((s) => (s.data === null ? { ...s, loading: true } : s))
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
      window.clearTimeout(timer)
      retryAt = Date.now() + wait
      timer = window.setTimeout(refresh, wait)
    }

    setState({ data: null, error: null, loading: true, at: null })
    void readCache<T>(key).then((entry) => {
      if (entry && !cancelled) setState((s) => (s.data === null ? { ...s, data: entry.data, at: entry.at } : s))
    })
    void refresh()
    const onVisible = () => !document.hidden && Date.now() >= retryAt && void refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [key, maxAgeMs])

  return state
}
