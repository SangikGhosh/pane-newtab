import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const stored = new Map<string, unknown>()
const writes: Record<string, unknown>[] = []
let deliver: (changes: Record<string, unknown>) => void = () => {}

vi.mock('../lib/storage', () => ({
  storageGet: async (keys: string[]) => Object.fromEntries(keys.filter((k) => stored.has(k)).map((k) => [k, stored.get(k)])),
  storageSet: async (items: Record<string, unknown>) => {
    writes.push(items)
    for (const [k, v] of Object.entries(items)) stored.set(k, v)
  },
  storageClear: async () => stored.clear(),
  onExternalChange: (listener: typeof deliver) => {
    deliver = listener
    return () => {}
  },
}))
vi.mock('../lib/idb', () => ({ assetKeys: async () => [], assetDelete: async () => {}, assetClearAll: async () => {} }))
const forgetToken = vi.fn(async () => {})
vi.mock('../features/widgets/calendar/google', () => ({ forgetToken }))

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', globalThis)
  vi.stubGlobal('addEventListener', () => {})
  vi.stubGlobal('document', { addEventListener: () => {}, visibilityState: 'visible' })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** A fresh tab: new module state, hydrated from `data`, with its startup writes done. */
async function openTab(data: Record<string, unknown>) {
  vi.resetModules()
  stored.clear()
  for (const [k, v] of Object.entries(data)) stored.set(k, v)
  const persistence = await import('./persistence')
  await persistence.hydrate()
  await vi.runAllTimersAsync()
  writes.length = 0
  const { useLayout } = await import('./layout')
  const { newWidget, useWidgets } = await import('./widgets')
  const { useSettings } = await import('./settings')
  const widget = () => newWidget('tasks', useSettings.getState().settings)
  return { ...persistence, useLayout, useWidgets, widget }
}

const at = (page: number, dx: number, dy: number) => ({ page, dx, dy })

describe('persistence', () => {
  it('writes the board items before their layout, so another tab never receives a position before its item', async () => {
    const tab = await openTab({ shortcuts: [], layout: {} })
    const widget = tab.widget()
    // The order addWidget uses: the position first, then the widget.
    tab.useLayout.getState().set(widget.id, at(1, 2, 0))
    tab.useWidgets.getState().add(widget)
    await vi.runAllTimersAsync()
    expect(writes.map((items) => Object.keys(items))).toEqual([['widgets', 'layout']])
  })

  it("keeps another tab's positions for items this tab doesn't have yet", async () => {
    const tab = await openTab({ shortcuts: [], layout: {} })
    const widget = tab.widget()
    deliver({ layout: { [widget.id]: at(1, 2, 0) } })
    expect(tab.useLayout.getState().positions[widget.id]).toEqual(at(1, 2, 0))
    deliver({ widgets: [widget] })
    await vi.runAllTimersAsync()
    expect(tab.useLayout.getState().positions[widget.id]).toEqual(at(1, 2, 0))
    expect(writes).toEqual([])
  })

  it("keeps a removed item's position when another tab opens, so Undo restores it in place", async () => {
    const tab = await openTab({ shortcuts: [], layout: {} })
    const widget = tab.widget()
    tab.useWidgets.getState().add(widget)
    tab.useLayout.getState().set(widget.id, at(0, 1, 1))
    await vi.runAllTimersAsync()
    tab.useWidgets.getState().remove(widget.id)
    await vi.runAllTimersAsync()

    // A new tab starts from what is stored now: no widget, but its position.
    const other = await openTab(Object.fromEntries(stored))
    expect(other.useLayout.getState().positions[widget.id]).toEqual(at(0, 1, 1))
    expect(writes).toEqual([])
  })

  it('drops positions of removed items when collecting garbage in the only open tab', async () => {
    const tab = await openTab({ shortcuts: [], layout: { ghost: at(0, 0, 0), search: at(0, -3, -2) } })
    await tab.collectGarbage()
    expect(tab.useLayout.getState().positions).toEqual({ search: at(0, -3, -2) })
  })

  it('erasing everything also forgets the Google token', async () => {
    const tab = await openTab({ shortcuts: [], layout: {} })
    vi.stubGlobal('localStorage', { removeItem: () => {} })
    vi.stubGlobal('location', { reload: () => {} })
    await tab.eraseEverything()
    expect(forgetToken).toHaveBeenCalled()
  })
})
