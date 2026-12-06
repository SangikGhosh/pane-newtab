import { beforeEach, describe, expect, it } from 'vitest'
import { useBoardUI } from '../../state/board'
import { ADD_ID, SEARCH_ID, useLayout } from '../../state/layout'
import { DEFAULT_SETTINGS, useSettings } from '../../state/settings'
import { useShortcuts, type Shortcut } from '../../state/shortcuts'
import { useUI } from '../../state/ui'
import { newWidget, useWidgets } from '../../state/widgets'
import { resetLayout, tidyCurrentPage } from './actions'
import type { Placed } from './layout'

const grid = { cols: 10, rows: 6 }
const placedAt = (id: string, page: number, x: number, y: number, w = 1, h = 1): Placed => ({ id, page, x, y, w, h })

beforeEach(() => {
  useSettings.setState({ settings: DEFAULT_SETTINGS })
  useShortcuts.setState({ shortcuts: [] })
  useWidgets.setState({ widgets: [] })
  useLayout.setState({ positions: {} })
  useUI.setState({ toast: null })
  useBoardUI.setState({ page: 0, grid, placed: [] })
})

describe('tidyCurrentPage', () => {
  const positions = {
    a: { page: 0, dx: -5, dy: -3 },
    b: { page: 0, dx: 4, dy: 2 },
    c: { page: 1, dx: -2, dy: 0 },
  }

  beforeEach(() => {
    useLayout.setState({ positions })
    useBoardUI.setState({ page: 0, placed: [placedAt('a', 0, 0, 0), placedAt('b', 0, 9, 5), placedAt('c', 1, 3, 3)] })
  })

  it('only changes items on the current page', () => {
    tidyCurrentPage()
    const after = useLayout.getState().positions
    expect(after.c).toEqual(positions.c)
    expect(after.a).not.toEqual(positions.a)
    expect(after.b).not.toEqual(positions.b)
    expect(after.a?.page).toBe(0)
    expect(after.b?.page).toBe(0)
  })

  it('undo restores positions exactly', () => {
    tidyCurrentPage()
    useUI.getState().toast?.action?.run()
    expect(useLayout.getState().positions).toBe(positions)
  })
})

describe('resetLayout', () => {
  it('positions every item', () => {
    const widget = newWidget('calendar', DEFAULT_SETTINGS)
    useShortcuts.setState({ shortcuts: [{ id: 's1' }, { id: 's2' }] as Shortcut[] })
    useWidgets.setState({ widgets: [widget] })
    useLayout.setState({ positions: { s1: { page: 2, dx: 1, dy: 1 }, gone: { page: 0, dx: 0, dy: 0 } } })
    resetLayout()
    const after = useLayout.getState().positions
    expect(Object.keys(after).sort()).toEqual([SEARCH_ID, 's1', 's2', widget.id, ADD_ID].sort())
    expect(after.s1?.page).toBe(0)
  })

  it('undo restores positions exactly', () => {
    const before = { [SEARCH_ID]: { page: 1, dx: 2, dy: 2 } }
    useLayout.setState({ positions: before })
    resetLayout()
    useUI.getState().toast?.action?.run()
    expect(useLayout.getState().positions).toBe(before)
  })
})
