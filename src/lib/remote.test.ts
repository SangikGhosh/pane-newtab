import { beforeEach, describe, expect, it, vi } from 'vitest'

const store = new Map<string, unknown>()
vi.mock('./storage', () => ({
  storageGet: async (keys: string[]) => Object.fromEntries(keys.filter((k) => store.has(k)).map((k) => [k, store.get(k)])),
  storageSet: async (items: Record<string, unknown>) => Object.entries(items).forEach(([k, v]) => store.set(k, v)),
}))

const { cached, nextRetry, RETRY_MIN_MS } = await import('./remote')

beforeEach(() => store.clear())

describe('cached', () => {
  it('returns fresh data without loading', async () => {
    store.set('cache:k', { data: 'old', at: 1000 })
    const load = vi.fn(async () => 'new')
    expect(await cached('k', 5000, load, 3000)).toEqual({ data: 'old', at: 1000, stale: false })
    expect(load).not.toHaveBeenCalled()
  })

  it('loads and stores when stale', async () => {
    store.set('cache:k', { data: 'old', at: 1000 })
    expect(await cached('k', 5000, async () => 'new', 9000)).toEqual({ data: 'new', at: 9000, stale: false })
    expect(store.get('cache:k')).toEqual({ data: 'new', at: 9000 })
  })

  it('loads when nothing is cached', async () => {
    expect((await cached('k', 5000, async () => 1, 10)).data).toBe(1)
  })

  it('keeps the old data when loading fails', async () => {
    store.set('cache:k', { data: 'old', at: 1000 })
    expect(await cached('k', 5000, () => Promise.reject(new Error('offline')), 9000)).toEqual({ data: 'old', at: 1000, stale: true })
  })

  it('rejects when loading fails and nothing is cached', async () => {
    await expect(cached('k', 5000, () => Promise.reject(new Error('offline')), 9000)).rejects.toThrow('offline')
  })
})

describe('backoff', () => {
  it('does not load again inside the retry window, even from a new page', async () => {
    store.set('cache:k', { data: 'old', at: 1000 })
    const load = vi.fn(() => Promise.reject(new Error('offline')))
    await cached('k', 5000, load, 9000)
    expect(await cached('k', 5000, load, 9000 + RETRY_MIN_MS - 1)).toMatchObject({ data: 'old', stale: true })
    expect(load).toHaveBeenCalledTimes(1)
    await cached('k', 5000, load, 9000 + RETRY_MIN_MS)
    expect(load).toHaveBeenCalledTimes(2)
    expect(store.get('cache:k:failed')).toEqual({ at: 9000 + RETRY_MIN_MS, failures: 2 })
  })

  it('rejects without loading inside the window when nothing is cached', async () => {
    const load = vi.fn(() => Promise.reject(new Error('offline')))
    await expect(cached('k', 5000, load, 100)).rejects.toThrow()
    await expect(cached('k', 5000, load, 200)).rejects.toThrow()
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('clears the failure after a successful load', async () => {
    store.set('cache:k:failed', { at: 0, failures: 3 })
    await cached('k', 5000, async () => 1, 10_000_000)
    expect(store.get('cache:k:failed')).toBeNull()
  })
})

describe('nextRetry', () => {
  it('doubles from a minute up to fifteen', () => {
    expect([1, 2, 3, 4, 5, 6, 20].map(nextRetry)).toEqual([RETRY_MIN_MS, 120_000, 240_000, 480_000, 900_000, 900_000, 900_000])
  })
})
