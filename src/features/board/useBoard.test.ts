import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../../state/settings'
import type { Shortcut } from '../../state/shortcuts'
import { newWidget } from '../../state/widgets'
import { widgetSpan } from '../widgets/defs'
import { boardMetrics } from './geometry'
import { boardEntries, clampPage } from './useBoard'

const metrics = boardMetrics(DEFAULT_SETTINGS.grid)
const grid = { cols: 10, rows: 5 }
const shortcuts = [{ id: 's1', title: 'A', url: 'https://a.test' }] as Shortcut[]
const withSearch = (visible: boolean) => ({ ...DEFAULT_SETTINGS, search: { ...DEFAULT_SETTINGS.search, visible } })

describe('boardEntries', () => {
  it('includes the search bar only while it is visible', () => {
    const shown = boardEntries({ settings: withSearch(true), shortcuts, widgets: [] }, metrics, grid)
    const hidden = boardEntries({ settings: withSearch(false), shortcuts, widgets: [] }, metrics, grid)
    expect(shown.some((e) => e.kind === 'search')).toBe(true)
    expect(hidden.some((e) => e.kind === 'search')).toBe(false)
  })

  it('includes shortcuts and the add tile as single cells', () => {
    const entries = boardEntries({ settings: DEFAULT_SETTINGS, shortcuts, widgets: [] }, metrics, grid)
    expect(entries.find((e) => e.id === 's1')).toMatchObject({ kind: 'shortcut', span: { w: 1, h: 1 } })
    expect(entries.find((e) => e.kind === 'add')).toMatchObject({ id: 'add', span: { w: 1, h: 1 } })
  })

  it('takes widget spans from their definitions', () => {
    const widget = newWidget('calendar', DEFAULT_SETTINGS)
    const entries = boardEntries({ settings: DEFAULT_SETTINGS, shortcuts: [], widgets: [widget] }, metrics, grid)
    expect(entries.find((e) => e.id === widget.id)).toMatchObject({ kind: 'widget', span: widgetSpan(widget, grid.cols) })
  })
})

describe('clampPage', () => {
  it('keeps the page within the page count', () => {
    expect(clampPage(5, 3)).toBe(2)
    expect(clampPage(-1, 3)).toBe(0)
    expect(clampPage(1, 3)).toBe(1)
  })
})
