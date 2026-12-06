import { clamp } from '../../lib/env'
import { lightnessFromY, yFromLightness, type RGB } from '../../lib/image'
import type { Settings } from '../../state/settings'
import type { WallpaperMeta } from '../../state/wallpapers'

export interface Appearance {
  dark: boolean
  classes: string
  vars: Record<string, string>
}

const BOOT_KEY = 'pane:boot'
const LIGHT_GLASS: RGB = [250, 250, 252]
const DARK_GLASS: RGB = [30, 30, 36]

const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => Math.round(v + (b[i]! - v) * t)) as RGB
const triplet = (c: RGB) => c.join(' ')

/** A light, clearly coloured version of the wallpaper's hue, as lock screens tint the clock. */
function pastel([r, g, b]: RGB): RGB {
  const max = Math.max(r, g, b) / 255
  const min = Math.min(r, g, b) / 255
  const delta = max - min
  const saturation = delta && delta / (1 - Math.abs(max + min - 1))
  let hue = 0
  if (delta) {
    if (max === r / 255) hue = ((g - b) / 255 / delta + 6) % 6
    else if (max === g / 255) hue = (b - r) / 255 / delta + 2
    else hue = (r - g) / 255 / delta + 4
  }
  // Clearly coloured, like iOS lock-screen tints; near-grey wallpapers stay near-white rather
  // than taking an arbitrary hue.
  const s = Math.min(0.9, saturation * 2)
  const l = 0.8
  const chroma = (1 - Math.abs(2 * l - 1)) * s
  const x = chroma * (1 - Math.abs((hue % 2) - 1))
  const [r1, g1, b1] = [[chroma, x, 0], [x, chroma, 0], [0, chroma, x], [0, x, chroma], [x, 0, chroma], [chroma, 0, x]][Math.floor(hue) % 6]!
  const m = l - chroma / 2
  return [r1!, g1!, b1!].map((v) => Math.round((v + m) * 255)) as RGB
}

/** Lightness of the wallpaper as actually displayed: after brightness, contrast and the dim overlay. */
/** Squircle radius 1.528 × nominal, capped at 50%; mirrors --squircle in index.css. */
const SQUIRCLE_CAP = 50 / 1.528

/**
 * A squircle maxes out its radius at SQUIRCLE_CAP and is still not a circle, so past that the
 * corner eases from squircle (superellipse 2) to round (1), ending fully round at 50%.
 */
function iconCorner(radius: number): string {
  return `superellipse(${(2 - clamp((radius - SQUIRCLE_CAP) / (50 - SQUIRCLE_CAP), 0, 1)).toFixed(3)})`
}

export function displayedLightness(lightness: number, wp: Settings['wallpaper']): number {
  const brightened = lightnessFromY(Math.min(1, yFromLightness(lightness) * (wp.brightness / 100)))
  const contrasted = clamp(0.5 + (brightened - 0.5) * (wp.contrast / 100), 0, 1)
  return lightnessFromY(yFromLightness(contrasted) * (1 - wp.dim / 100))
}

export function computeAppearance(settings: Settings, wallpaper: WallpaperMeta, systemDark: boolean): Appearance {
  const { appearance, grid, search, wallpaper: wp, general } = settings
  const center = displayedLightness(wallpaper.centerLightness, wp)

  const dark =
    appearance.theme === 'dark' ||
    (appearance.theme === 'system' && systemDark) ||
    (appearance.theme === 'wallpaper' && center < 0.58)

  const tint = wallpaper.tint
  const glass = appearance.wallpaperTint
    ? dark
      ? mix(DARK_GLASS, mix(tint, [0, 0, 0], 0.7), 0.35)
      : mix(LIGHT_GLASS, tint, 0.12)
    : dark
      ? DARK_GLASS
      : LIGHT_GLASS

  // Strengthen separation where the material sits on a background close to its own tone.
  const lowSeparation = dark ? center < 0.22 : center > 0.74
  const wallInkDark = grid.labelColor === 'dark' || (grid.labelColor === 'auto' && center > 0.68)

  const filters = [
    wp.brightness !== 100 && `brightness(${wp.brightness / 100})`,
    wp.contrast !== 100 && `contrast(${wp.contrast / 100})`,
    wp.saturation !== 100 && `saturate(${wp.saturation / 100})`,
    wp.blur > 0 && `blur(${wp.blur}px)`,
  ].filter(Boolean)

  const vars: Record<string, string> = {
    '--ink': dark ? '255 255 255' : '0 0 0',
    '--glass': triplet(glass),
    '--accent': dark ? '10 132 255' : '0 122 255',
    '--danger': dark ? '255 69 58' : '255 59 48',
    '--rim-a': String(dark ? (lowSeparation ? 0.72 : 0.62) : 0.9),
    '--rim-shade': String(dark ? 0 : 0.07),
    '--edge-a': String(dark ? (lowSeparation ? 0.3 : 0.2) : lowSeparation ? 0.14 : 0.1),
    '--shadow-a': String(dark ? 0.3 : lowSeparation ? 0.16 : 0.12),
    // Light glass needs more white to read as a surface; reduced transparency makes it near-opaque.
    '--mat-alpha': String(appearance.reduceTransparency ? 5 : (appearance.translucency / 100) * (dark ? 1 : 1.5)),
    '--mat-blur': String(appearance.reduceTransparency ? 0 : appearance.blur / 100),
    '--wall-ink': wallInkDark ? '22 22 26' : '255 255 255',
    '--wall-ink-shadow': wallInkDark
      ? '0 1px 1px rgb(255 255 255 / 0.3)'
      : '0 1px 2px rgb(0 0 0 / 0.35), 0 0 10px rgb(0 0 0 / 0.18)',
    '--label-color': grid.labelColor === 'custom' ? grid.labelCustomColor : 'rgb(var(--wall-ink) / 0.94)',
    '--wall-bg': `rgb(${triplet(mix(tint, [0, 0, 0], 0.35))})`,
    '--clock-tint': triplet(pastel(tint)),
    '--boot-placeholder': `url("${wallpaper.placeholder}")`,

    '--cols': String(grid.columns),
    '--rows': String(grid.rows),
    '--gap-x': `${grid.gapX}px`,
    '--gap-y': `${grid.gapY}px`,
    '--icon-size': `${grid.iconSize}px`,
    '--icon-radius': `${grid.iconRadius}%`,
    '--icon-corner': iconCorner(grid.iconRadius),
    '--plate-opacity': String(grid.plateOpacity / 100),
    '--label-size': `${grid.labelSize}px`,
    '--label-display': grid.showLabels ? 'block' : 'none',
    '--label-on': grid.showLabels ? '1' : '0',
    '--grid-max-w': `${grid.maxWidth}px`,
    '--grid-justify': grid.align,
    '--grid-align': grid.align === 'center' ? 'center' : `flex-${grid.align}`,
    '--offset-y': `${grid.offsetY}vh`,

    '--search-w': `${search.width}px`,
    '--search-h': `${search.height}px`,
    '--search-glass': String(search.glass / 100),
    '--search-display': search.visible ? 'flex' : 'none',

    '--wp-fit': wp.fit,
    '--wp-pos': `${wp.positionX}% ${wp.positionY}%`,
    '--wp-scale': String(wp.scale / 100),
    '--wp-blur': `${wp.blur}px`,
    '--wp-filter': filters.length ? filters.join(' ') : 'none',
    '--wp-dim': String(wp.dim / 100),
  }

  const classes = [
    dark ? 'theme-dark' : 'theme-light',
    `hover-${grid.hover}`,
    general.motion === 'reduced' && 'reduce-motion',
    general.motion === 'full' && 'motion-full',
  ]
    .filter(Boolean)
    .join(' ')

  return { dark, classes, vars }
}

export function applyAppearance({ classes, vars }: Appearance): void {
  const root = document.documentElement
  root.className = classes
  for (const [key, value] of Object.entries(vars)) root.style.setProperty(key, value)
  try {
    localStorage.setItem(BOOT_KEY, JSON.stringify({ classes, vars }))
  } catch {
    // Storage full or unavailable: boot simply falls back to defaults.
  }
}

export function clearBootSnapshot(): void {
  localStorage.removeItem(BOOT_KEY)
}
