import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../../state/settings'
import { newWidget, sanitizeWidgets } from '../../state/widgets'
import { WIDGET_DEFS, widgetSpan, type WidgetType } from './defs'

const settings = DEFAULT_SETTINGS
const types = Object.keys(WIDGET_DEFS) as WidgetType[]

describe('widget defs', () => {
  it.each(types)('%s has a default size in its sizes', (type) => {
    const widget = newWidget(type, settings)
    expect(WIDGET_DEFS[type].sizes).toContain(widget.size)
    expect(widget.size).toBe(WIDGET_DEFS[type].sizes[0])
  })

  it.each(types)('%s defaults pass their own sanitizer', (type) => {
    const def = WIDGET_DEFS[type] as { defaults(s: typeof settings): unknown; sanitize(v: unknown, s: typeof settings): unknown }
    const defaults = def.defaults(settings)
    expect(def.sanitize(defaults, settings)).toEqual(defaults)
  })

  it('new clocks take the style and size from settings', () => {
    const custom = { ...settings, clock: { ...settings.clock, style: 'world' as const, size: 'large' as const } }
    expect(newWidget('clock', custom)).toMatchObject({ size: 'large', config: { style: 'world' } })
  })

  it('clock spans follow the face and the column count', () => {
    const clock = { id: 'c', type: 'clock' as const, size: 'large' as const, config: { style: 'lock' as const } }
    expect(widgetSpan(clock, 10)).toEqual({ w: 6, h: 3 })
    expect(widgetSpan(clock, 4)).toEqual({ w: 4, h: 2 })
  })

  it('spans never exceed the column count', () => {
    for (const type of types) expect(widgetSpan(newWidget(type, settings), 2).w).toBeLessThanOrEqual(2)
  })
})

describe('sanitizeWidgets', () => {
  const raw = (type: string, config: unknown = {}, extra: object = {}) => ({ id: type + Math.random(), type, size: 'small', config, ...extra })

  it('drops unknown types and non-objects', () => {
    expect(sanitizeWidgets([raw('nope'), null, 3, raw('battery')], settings).map((w) => w.type)).toEqual(['battery'])
    expect(sanitizeWidgets('x', settings)).toEqual([])
  })

  it('dedupes ids', () => {
    const list = sanitizeWidgets([raw('battery', {}, { id: 'a' }), raw('battery', {}, { id: 'a' })], settings)
    expect(new Set(list.map((w) => w.id)).size).toBe(2)
    expect(list[0]!.id).toBe('a')
  })

  it('replaces a size the type lacks with its default', () => {
    expect(sanitizeWidgets([raw('ask', {}, { size: 'small' })], settings)[0]!.size).toBe('medium')
    expect(sanitizeWidgets([raw('battery', {}, { size: 'large' })], settings)[0]!.size).toBe('small')
  })

  it.each(types)('%s never keeps a stored size outside its sizes', (type) => {
    for (const size of ['small', 'medium', 'large', 'huge', undefined]) {
      expect(WIDGET_DEFS[type].sizes).toContain(sanitizeWidgets([raw(type, {}, { size })], settings)[0]!.size)
    }
  })

  it('a large calendar, today, stocks or focus widget falls back to its default size', () => {
    for (const type of ['calendar', 'today', 'stocks', 'focus'] as const) {
      expect(sanitizeWidgets([raw(type, {}, { size: 'large' })], settings)[0]!.size).toBe(WIDGET_DEFS[type].sizes[0])
    }
    expect(sanitizeWidgets([raw('calendar', {}, { size: 'large' })], settings)[0]!.size).toBe('small')
  })

  it('stocks drops repeated symbols, ignoring case, keeping the first', () => {
    const [w] = sanitizeWidgets([raw('stocks', { symbols: ['AAPL', 'msft', 'aapl', 'MSFT', 'A', 'B', 'C'] })], settings)
    expect(w!.config).toEqual({ symbols: ['AAPL', 'msft', 'A', 'B'] })
  })

  it('stocks keeps at most 4 symbols', () => {
    const [w] = sanitizeWidgets([raw('stocks', { symbols: ['A', 'B', 'C', 'D', 'E'] })], settings)
    expect(w!.config).toEqual({ symbols: ['A', 'B', 'C', 'D'] })
  })

  it('tasks drops items without text', () => {
    const items = [{ id: '1', text: 'a', done: true }, { id: '2', text: '  ', done: false }, { id: '3', done: false }]
    const [w] = sanitizeWidgets([raw('tasks', { title: 'T', items })], settings)
    expect(w!.config).toEqual({ title: 'T', items: [{ id: '1', text: 'a', done: true }] })
  })

  it('focus clamps minutes to 1-120', () => {
    const [w] = sanitizeWidgets([raw('focus', { focusMin: 500, breakMin: 0 })], settings)
    expect(w!.config).toMatchObject({ focusMin: 120, breakMin: 1 })
  })

  it('clock falls back to the settings style for unknown styles', () => {
    const [w] = sanitizeWidgets([raw('clock', { style: 'nope' })], settings)
    expect(w!.config).toEqual({ style: settings.clock.style })
  })
})
