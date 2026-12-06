import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const event = () => ({ addListener: vi.fn(), removeListener: vi.fn() })

describe('watchMedia', () => {
  const chromeStub = {
    runtime: { id: 'pane', onMessage: event() },
    tabs: { onUpdated: event(), onRemoved: event(), query: vi.fn(async () => []) },
    permissions: { contains: vi.fn(async () => false), onAdded: event(), onRemoved: event() },
  }

  beforeEach(() => {
    vi.resetModules()
    vi.stubGlobal('chrome', chromeStub)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('keeps sessions until the last watcher leaves', async () => {
    const { useMedia, watchMedia } = await import('./media')
    const first = watchMedia()
    const second = watchMedia()
    expect(chromeStub.runtime.onMessage.addListener).toHaveBeenCalledTimes(1)
    useMedia.setState({ sessions: { a: {} as never } })

    first()
    first()
    expect(Object.keys(useMedia.getState().sessions)).toEqual(['a'])
    expect(chromeStub.runtime.onMessage.removeListener).not.toHaveBeenCalled()

    second()
    expect(useMedia.getState().sessions).toEqual({})
    expect(chromeStub.runtime.onMessage.removeListener).toHaveBeenCalledTimes(1)
  })
})
