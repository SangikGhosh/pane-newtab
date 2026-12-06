import { create } from 'zustand'
import { WIDGET_DEFS, type Widget, type WidgetDef, type WidgetSize, type WidgetType } from '../features/widgets/defs'
import { uid } from '../lib/env'
import type { Settings } from './settings'

interface WidgetsState {
  widgets: Widget[]
  add: (widget: Widget) => void
  /** Shallow-merges `patch.config` into the widget's config; `size` is replaced. */
  update: (id: string, patch: { size?: WidgetSize; config?: object }) => void
  remove: (id: string) => { widget: Widget; index: number } | null
  restore: (widget: Widget, index: number) => void
}

export const useWidgets = create<WidgetsState>()((set, get) => ({
  widgets: [],
  add: (widget) => set((state) => ({ widgets: [...state.widgets, widget] })),
  update: (id, patch) =>
    set((state) => ({
      widgets: state.widgets.map((w) =>
        w.id === id ? ({ ...w, size: patch.size ?? w.size, config: { ...w.config, ...patch.config } } as Widget) : w,
      ),
    })),
  remove: (id) => {
    const index = get().widgets.findIndex((w) => w.id === id)
    const widget = get().widgets[index]
    if (!widget) return null
    set((state) => ({ widgets: state.widgets.filter((w) => w.id !== id) }))
    return { widget, index }
  },
  restore: (widget, index) =>
    set((state) => {
      const next = [...state.widgets]
      next.splice(Math.min(index, next.length), 0, widget)
      return { widgets: next }
    }),
}))

const def = (type: WidgetType) => WIDGET_DEFS[type] as WidgetDef<WidgetType>

export function newWidget(type: WidgetType, settings: Settings): Widget {
  const size = type === 'clock' ? settings.clock.size : def(type).sizes[0]!
  return { id: uid(), type, size, config: def(type).defaults(settings) } as Widget
}

export function sanitizeWidgets(input: unknown, settings: Settings): Widget[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  const result: Widget[] = []
  for (const item of input) {
    if (!item || typeof item !== 'object') continue
    const { id, type, size, config } = item as Record<string, unknown>
    if (typeof type !== 'string' || !Object.hasOwn(WIDGET_DEFS, type)) continue
    const widgetDef = def(type as WidgetType)
    const safeId = typeof id === 'string' && id && !seen.has(id) ? id : uid()
    seen.add(safeId)
    result.push({
      id: safeId,
      type,
      size: widgetDef.sizes.find((s) => s === size) ?? widgetDef.sizes[0],
      config: widgetDef.sanitize(config, settings),
    } as Widget)
  }
  return result
}
