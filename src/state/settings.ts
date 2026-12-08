import { create } from 'zustand'

export type ThemeMode = 'system' | 'light' | 'dark' | 'wallpaper'
export type MotionMode = 'system' | 'reduced' | 'full'
export type OpenIn = 'current' | 'new'
export type WallpaperFit = 'cover' | 'contain' | 'fill'
export type PlateStyle = 'frosted' | 'adaptive' | 'none'
export type LabelColor = 'auto' | 'light' | 'dark' | 'custom'
export type HoverEffect = 'lift' | 'magnify' | 'none'
export type SearchEngine = 'default' | 'custom'
export const CLOCK_STYLES = [
  'lock', 'classic', 'classic-round', 'bold-digital', 'world', 'soft-digital', 'soft-roman', 'serif', 'dots',
  'station', 'matrix', 'matrix-label', 'bold-hands', 'pill', 'oval', 'scallop',
] as const
export type ClockStyle = (typeof CLOCK_STYLES)[number]
export const CLOCK_SIZES = ['small', 'medium', 'large'] as const
export type ClockSize = (typeof CLOCK_SIZES)[number]
export const BIG_CLOCK_STYLES = ['lockscreen', 'rounded', 'glass', 'rounded-glass', 'flip', 'emboss'] as const
export type BigClockStyle = (typeof BIG_CLOCK_STYLES)[number]
export const CLOCK_FONTS = ['auto', 'rounded', 'stencil', 'sf', 'outfit', 'manrope', 'space-grotesk', 'fraunces', 'jetbrains-mono', 'bebas'] as const
export type ClockFont = (typeof CLOCK_FONTS)[number]
export const MEDIA_POSITIONS = ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right'] as const
export type MediaPosition = (typeof MEDIA_POSITIONS)[number]
export type PlayerStyle = 'full' | 'compact'

export interface Settings {
  general: {
    openIn: OpenIn
    motion: MotionMode
  }
  appearance: {
    theme: ThemeMode
    /** Percent multiplier for material opacity (50–150). */
    translucency: number
    /** Percent multiplier for backdrop blur (0–150). */
    blur: number
    wallpaperTint: boolean
    /** Rim refraction on glass surfaces. */
    liquid: boolean
    reduceTransparency: boolean
  }
  wallpaper: {
    activeId: string
    fit: WallpaperFit
    blur: number
    dim: number
    brightness: number
    contrast: number
    saturation: number
    scale: number
    positionX: number
    positionY: number
  }
  grid: {
    gapX: number
    gapY: number
    iconSize: number
    iconRadius: number
    plate: PlateStyle
    plateOpacity: number
    showLabels: boolean
    labelSize: number
    labelColor: LabelColor
    labelCustomColor: string
    hover: HoverEffect
  }
  search: {
    visible: boolean
    width: number
    height: number
    glass: number
    openUrls: boolean
    openIn: OpenIn
    engine: SearchEngine
    customUrl: string
  }
  clock: {
    /** Size of the next clock added to the board; the style is chosen in the widget list and this one is the fallback. */
    style: ClockStyle
    size: ClockSize
    hour24: boolean
    seconds: boolean
    /** Comma-separated city ids for the world clock. */
    cities: string
    /** Simple mode: only the wallpaper and a large clock. */
    simple: boolean
    bigStyle: BigClockStyle
    bigSize: number
    /** Font of the large clock; 'auto' is each style's own. */
    font: ClockFont
    showDate: boolean
    /** Lock Screen style: round widgets under the time. */
    widgets: boolean
    /** Bold style's background, as the icons' plates: frosted or clear glass, and how opaque. */
    boldPlate: 'frosted' | 'adaptive'
    boldOpacity: number
    /** Bold style's paints for the time, the dots between and the weekday: see clock/boldColours. */
    boldTime: string
    boldDots: string
    boldDay: string
  }
  media: {
    /** The Now Playing player, shown while a tab plays audio or video. */
    visible: boolean
    position: MediaPosition
    style: PlayerStyle
  }
  widgets: {
    units: 'c' | 'f'
    /** Tasks' background, as the icons' plates: frosted or clear glass, and how opaque. */
    tasksPlate: 'frosted' | 'adaptive'
    tasksOpacity: number
    /** Frosted Tasks: the theme's tint, or always light or dark. */
    tasksTint: 'auto' | 'light' | 'dark'
    /** Calendar's background, as Tasks'. */
    calendarPlate: 'frosted' | 'adaptive'
    calendarOpacity: number
    calendarTint: 'auto' | 'light' | 'dark'
  }
}

export type SectionKey = keyof Settings

export const DEFAULT_WALLPAPER_ID = 'dusk'

export const DEFAULT_SETTINGS: Settings = {
  general: { openIn: 'current', motion: 'system' },
  appearance: { theme: 'wallpaper', translucency: 100, blur: 100, wallpaperTint: true, liquid: true, reduceTransparency: false },
  wallpaper: {
    activeId: DEFAULT_WALLPAPER_ID,
    fit: 'cover',
    blur: 0,
    dim: 0,
    brightness: 100,
    contrast: 100,
    saturation: 100,
    scale: 100,
    positionX: 50,
    positionY: 50,
  },
  grid: {
    gapX: 28,
    gapY: 24,
    iconSize: 60,
    /** Apple's app-icon corner is 22.37% of the icon size. */
    iconRadius: 22,
    plate: 'frosted',
    plateOpacity: 80,
    showLabels: true,
    labelSize: 12,
    labelColor: 'auto',
    labelCustomColor: '#ffffff',
    hover: 'lift',
  },
  search: {
    visible: true,
    width: 560,
    height: 48,
    glass: 100,
    openUrls: true,
    openIn: 'current',
    engine: 'default',
    customUrl: 'https://duckduckgo.com/?q=%s',
  },
  clock: {
    style: 'classic',
    size: 'medium',
    hour24: /h2[34]/.test(new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle ?? ''),
    seconds: true,
    cities: 'cupertino,tokyo,sydney,paris',
    simple: false,
    bigStyle: 'lockscreen',
    bigSize: 100,
    font: 'auto',
    showDate: true,
    widgets: true,
    boldPlate: 'frosted',
    boldOpacity: 100,
    boldTime: 'ink',
    boldDots: '#ff453a',
    boldDay: '#ff453a',
  },
  media: { visible: true, position: 'top-right', style: 'full' },
  widgets: { units: navigator.language === 'en-US' ? 'f' : 'c', tasksPlate: 'adaptive', tasksOpacity: 80, tasksTint: 'auto', calendarPlate: 'adaptive', calendarOpacity: 80, calendarTint: 'auto' },
}

/** Numeric bounds, used by the sliders and to sanitise stored or imported values. */
export const LIMITS = {
  appearance: { translucency: [50, 150], blur: [0, 150] },
  wallpaper: {
    blur: [0, 40], dim: [0, 80], brightness: [50, 150], contrast: [50, 150], saturation: [0, 200],
    scale: [100, 200], positionX: [0, 100], positionY: [0, 100],
  },
  grid: {
    gapX: [8, 64], gapY: [8, 64], iconSize: [40, 96], iconRadius: [0, 50],
    plateOpacity: [0, 100], labelSize: [10, 15],
  },
  search: { width: [360, 820], height: [40, 64], glass: [0, 150] },
  clock: { bigSize: [60, 140], boldOpacity: [0, 100] },
  widgets: { tasksOpacity: [0, 100], calendarOpacity: [0, 100] },
} as const satisfies { [S in SectionKey]?: { [K in keyof Settings[S]]?: readonly [number, number] } }

const ENUMS: { [S in SectionKey]?: { [K in keyof Settings[S]]?: readonly string[] } } = {
  general: { openIn: ['current', 'new'], motion: ['system', 'reduced', 'full'] },
  appearance: { theme: ['system', 'light', 'dark', 'wallpaper'] },
  wallpaper: { fit: ['cover', 'contain', 'fill'] },
  grid: {
    plate: ['frosted', 'adaptive', 'none'],
    labelColor: ['auto', 'light', 'dark', 'custom'],
    hover: ['lift', 'magnify', 'none'],
  },
  search: { engine: ['default', 'custom'] },
  clock: { style: CLOCK_STYLES, size: CLOCK_SIZES, bigStyle: BIG_CLOCK_STYLES, font: CLOCK_FONTS, boldPlate: ['frosted', 'adaptive'] },
  media: { position: MEDIA_POSITIONS, style: ['full', 'compact'] },
  widgets: {
    units: ['c', 'f'],
    tasksPlate: ['frosted', 'adaptive'],
    tasksTint: ['auto', 'light', 'dark'],
    calendarPlate: ['frosted', 'adaptive'],
    calendarTint: ['auto', 'light', 'dark'],
  },
}

/** Merges unknown input over the defaults, keeping only well-typed, in-range values. */
export function sanitizeSettings(input: unknown): Settings {
  const result = structuredClone(DEFAULT_SETTINGS)
  if (!input || typeof input !== 'object') return result
  for (const section of Object.keys(result) as SectionKey[]) {
    const stored = (input as Record<string, unknown>)[section]
    if (!stored || typeof stored !== 'object') continue
    const target = result[section] as Record<string, unknown>
    const limits = (LIMITS as Record<string, Record<string, readonly [number, number]>>)[section] ?? {}
    const enums = (ENUMS as Record<string, Record<string, readonly string[]>>)[section] ?? {}
    for (const [key, value] of Object.entries(stored)) {
      const fallback = target[key]
      if (fallback === undefined || typeof value !== typeof fallback) continue
      if (typeof value === 'number') {
        const range = limits[key]
        if (!Number.isFinite(value)) continue
        target[key] = range ? Math.min(range[1], Math.max(range[0], value)) : value
      } else if (typeof value === 'string' && enums[key] && !enums[key].includes(value)) {
        continue
      } else {
        target[key] = value
      }
    }
  }
  return result
}

interface SettingsState {
  settings: Settings
  update: <S extends SectionKey>(section: S, patch: Partial<Settings[S]>) => void
  resetSection: (section: SectionKey, keys?: string[]) => void
  replace: (settings: Settings) => void
}

export const useSettings = create<SettingsState>()((set) => ({
  settings: DEFAULT_SETTINGS,
  update: (section, patch) =>
    set((state) => ({ settings: { ...state.settings, [section]: { ...state.settings[section], ...patch } } })),
  resetSection: (section, keys) =>
    set((state) => {
      const defaults = DEFAULT_SETTINGS[section] as Record<string, unknown>
      const next = { ...(state.settings[section] as Record<string, unknown>) }
      for (const key of keys ?? Object.keys(defaults)) next[key] = defaults[key]
      return { settings: { ...state.settings, [section]: next } }
    }),
  replace: (settings) => set({ settings }),
}))
