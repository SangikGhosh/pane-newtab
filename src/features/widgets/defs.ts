import type { Span } from '../board/layout'
import { faceSpan } from '../clock/spans'
import { CLOCK_STYLES, type ClockSize, type ClockStyle, type Settings } from '../../state/settings'
import { uid } from '../../lib/env'

export type WidgetType = 'clock' | 'calendar' | 'today' | 'tasks' | 'ask' | 'weather' | 'stocks' | 'countdown' | 'focus' | 'battery' | 'music'
export type WidgetSize = ClockSize
export const ASK_PROVIDERS = ['chatgpt', 'gemini', 'claude', 'perplexity', 'grok', 'copilot', 'deepseek'] as const
export type AskProvider = (typeof ASK_PROVIDERS)[number]

export interface WidgetConfigs {
  clock: { style: ClockStyle }
  calendar: Record<string, never>
  today: Record<string, never>
  tasks: { title: string; items: { id: string; text: string; done: boolean }[] }
  ask: { provider: AskProvider }
  weather: { place: { name: string; lat: number; lon: number } | null }
  stocks: { symbols: string[] }
  countdown: { title: string; date: string; time: string }
  focus: { focusMin: number; breakMin: number; phase: 'focus' | 'break'; endsAt: number | null; remainingMs: number }
  battery: Record<string, never>
  music: Record<string, never>
}

export type Widget = { [T in WidgetType]: { id: string; type: T; size: WidgetSize; config: WidgetConfigs[T] } }[WidgetType]

export interface WidgetDef<T extends WidgetType> {
  name: string
  /** The first size is the default. */
  sizes: readonly WidgetSize[]
  span(size: WidgetSize, config: WidgetConfigs[T], cols: number): Span
  defaults(settings: Settings): WidgetConfigs[T]
  sanitize(value: unknown, settings: Settings): WidgetConfigs[T]
}

const MAX_STOCKS = 4

const record = (value: unknown): Record<string, unknown> => (value && typeof value === 'object' ? (value as Record<string, unknown>) : {})
const text = (value: unknown, fallback: string, max = 80) => (typeof value === 'string' ? value.slice(0, max) : fallback)
const minutes = (value: unknown, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(120, Math.max(1, Math.round(value))) : fallback

const isDate = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))
const isTime = (value: unknown): value is string => value === '' || (typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value))

const nextNewYear = () => `${new Date().getFullYear() + 1}-01-01`

/** A fixed-size widget: the span is the same whatever the config, clamped to the columns. */
function fixed(sizes: Partial<Record<WidgetSize, [number, number]>>) {
  const list = Object.keys(sizes) as WidgetSize[]
  return {
    sizes: list,
    span: (size: WidgetSize, _config: unknown, cols: number): Span => {
      const [w, h] = sizes[size] ?? sizes[list[0]!]!
      return { w: Math.min(w, cols), h }
    },
  }
}

const noConfig = (): Record<string, never> => ({})

export const WIDGET_DEFS: { [T in WidgetType]: WidgetDef<T> } = {
  clock: {
    name: 'Clock',
    sizes: ['medium', 'small', 'large'],
    span: (size, config, cols) => {
      const [w, h] = faceSpan(config.style, size, cols)
      return { w, h }
    },
    defaults: (settings) => ({ style: settings.clock.style }),
    sanitize: (value, settings) => {
      const { style } = record(value)
      return { style: CLOCK_STYLES.find((s) => s === style) ?? settings.clock.style }
    },
  },
  calendar: { name: 'Calendar', ...fixed({ small: [2, 2], medium: [4, 2] }), defaults: noConfig, sanitize: noConfig },
  today: { name: 'Today', ...fixed({ small: [2, 2], medium: [4, 2] }), defaults: noConfig, sanitize: noConfig },
  tasks: {
    name: 'Tasks',
    ...fixed({ small: [2, 2], medium: [4, 2], large: [4, 4] }),
    defaults: () => ({ title: 'Tasks', items: [] }),
    sanitize: (value) => {
      const { title, items } = record(value)
      const seen = new Set<string>()
      return {
        title: text(title, 'Tasks'),
        items: (Array.isArray(items) ? items : []).flatMap((item) => {
          const { id, text: body, done } = record(item)
          if (typeof body !== 'string' || !body.trim()) return []
          const safeId = typeof id === 'string' && !seen.has(id) ? id : uid()
          seen.add(safeId)
          return { id: safeId, text: body.slice(0, 200), done: done === true }
        }),
      }
    },
  },
  ask: {
    name: 'Ask AI',
    ...fixed({ medium: [4, 1], large: [4, 2] }),
    defaults: () => ({ provider: 'chatgpt' }),
    sanitize: (value) => ({ provider: ASK_PROVIDERS.find((p) => p === record(value).provider) ?? 'chatgpt' }),
  },
  weather: {
    name: 'Weather',
    ...fixed({ small: [2, 2], medium: [4, 2], large: [4, 4] }),
    defaults: () => ({ place: null }),
    sanitize: (value) => {
      const { name, lat, lon } = record(record(value).place)
      const valid = typeof name === 'string' && typeof lat === 'number' && typeof lon === 'number' && Number.isFinite(lat) && Number.isFinite(lon)
      return { place: valid ? { name: name.slice(0, 80), lat, lon } : null }
    },
  },
  stocks: {
    name: 'Stocks',
    ...fixed({ small: [2, 2], medium: [4, 2] }),
    defaults: () => ({ symbols: ['^DJI'] }),
    sanitize: (value) => {
      const { symbols } = record(value)
      const list = (Array.isArray(symbols) ? symbols : [])
        .filter((s): s is string => typeof s === 'string' && s.trim() !== '')
        .map((s) => s.trim().slice(0, 20))
        .filter((s, i, all) => all.findIndex((other) => other.toUpperCase() === s.toUpperCase()) === i)
      return { symbols: list.length ? list.slice(0, MAX_STOCKS) : ['^DJI'] }
    },
  },
  countdown: {
    name: 'Countdown',
    ...fixed({ small: [2, 2], medium: [4, 2] }),
    defaults: () => ({ title: 'New Year', date: nextNewYear(), time: '' }),
    sanitize: (value) => {
      const { title, date, time } = record(value)
      return { title: text(title, 'New Year'), date: isDate(date) ? date : nextNewYear(), time: isTime(time) ? time : '' }
    },
  },
  focus: {
    name: 'Focus Timer',
    ...fixed({ small: [2, 2], medium: [4, 2] }),
    defaults: () => ({ focusMin: 25, breakMin: 5, phase: 'focus', endsAt: null, remainingMs: 25 * 60000 }),
    sanitize: (value) => {
      const v = record(value)
      const focusMin = minutes(v.focusMin, 25)
      const phase = v.phase === 'break' ? 'break' : 'focus'
      const full = (phase === 'focus' ? focusMin : minutes(v.breakMin, 5)) * 60000
      return {
        focusMin,
        breakMin: minutes(v.breakMin, 5),
        phase,
        endsAt: typeof v.endsAt === 'number' && Number.isFinite(v.endsAt) ? v.endsAt : null,
        remainingMs: typeof v.remainingMs === 'number' && Number.isFinite(v.remainingMs) ? Math.min(full, Math.max(0, v.remainingMs)) : full,
      }
    },
  },
  battery: { name: 'Battery', ...fixed({ small: [2, 2] }), defaults: noConfig, sanitize: noConfig },
  music: { name: 'Music', ...fixed({ small: [2, 2], medium: [4, 2] }), defaults: noConfig, sanitize: noConfig },
}

export function widgetSpan(widget: Widget, cols: number): Span {
  const def = WIDGET_DEFS[widget.type] as WidgetDef<WidgetType>
  return def.span(widget.size, widget.config as never, cols)
}
