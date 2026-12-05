import bebasUrl from '@fontsource/bebas-neue/files/bebas-neue-latin-400-normal.woff2?url'
import frauncesUrl from '@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2?url'
import jetbrainsUrl from '@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2?url'
import manropeUrl from '@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2?url'
import outfitUrl from '@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2?url'
import spaceGroteskUrl from '@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2?url'
import { useEffect, useState } from 'react'
import type { BigClockStyle, ClockFont } from '../../state/settings'

export type DigitFont = Exclude<ClockFont, 'auto'>

export interface FontSpec {
  name: string
  /** CSS font family; absent for Pane's own fonts, whose digits are drawn paths. */
  family?: string
  weight: number
  /** Tracking in em: large display digits read better a little tighter. */
  tracking: number
}

// Apple's SF Pro may only be used on Apple devices, so it is never bundled: Macs use the
// installed copy, and everything else falls back to Inter, the closest open design.
export const FONTS: Record<DigitFont, FontSpec> = {
  rounded: { name: 'Pane Rounded', weight: 700, tracking: 0 },
  stencil: { name: 'Pane Stencil', weight: 700, tracking: 0 },
  sf: { name: 'SF Pro', family: '-apple-system, "SF Pro Display", "Inter Variable", sans-serif', weight: 700, tracking: -0.035 },
  outfit: { name: 'Outfit', family: '"Pane Outfit"', weight: 600, tracking: -0.02 },
  manrope: { name: 'Manrope', family: '"Pane Manrope"', weight: 700, tracking: -0.03 },
  'space-grotesk': { name: 'Space Grotesk', family: '"Pane Space Grotesk"', weight: 600, tracking: -0.03 },
  fraunces: { name: 'Fraunces', family: '"Pane Fraunces"', weight: 600, tracking: -0.01 },
  'jetbrains-mono': { name: 'JetBrains Mono', family: '"Pane JetBrains Mono"', weight: 600, tracking: -0.02 },
  bebas: { name: 'Bebas Neue', family: '"Pane Bebas Neue"', weight: 400, tracking: 0.01 },
}

const FACES: [family: string, url: string, weight: string][] = [
  ['Pane Outfit', outfitUrl, '100 900'],
  ['Pane Manrope', manropeUrl, '200 800'],
  ['Pane Space Grotesk', spaceGroteskUrl, '300 700'],
  ['Pane Fraunces', frauncesUrl, '100 900'],
  ['Pane JetBrains Mono', jetbrainsUrl, '100 800'],
  ['Pane Bebas Neue', bebasUrl, '400'],
]

// Registered up front but fetched only when first used.
for (const [family, url, weight] of FACES) document.fonts.add(new FontFace(family, `url(${url})`, { weight }))

const STYLE_FONTS: Record<BigClockStyle, DigitFont> = {
  lockscreen: 'sf',
  rounded: 'rounded',
  glass: 'stencil',
  'rounded-glass': 'rounded',
  flip: 'sf',
  emboss: 'rounded',
}

export function fontFor(style: BigClockStyle, font: ClockFont): DigitFont {
  return font === 'auto' ? STYLE_FONTS[style] : font
}

export const cssFont = (spec: FontSpec, sizePx: number) => `${spec.weight} ${sizePx}px ${spec.family}`

const loaded = new Set<DigitFont>(['rounded', 'stencil'])
const pending = new Map<DigitFont, Promise<void>>()

function loadFont(font: DigitFont): Promise<void> {
  let promise = pending.get(font)
  if (!promise) {
    promise = document.fonts
      .load(cssFont(FONTS[font], 100), '0123456789:')
      .then(() => {})
      .catch(() => {})
      .finally(() => loaded.add(font))
    pending.set(font, promise)
  }
  return promise
}

/** Whether `font` can be measured and drawn yet; loads it on first use. */
export function useFontReady(font: DigitFont): boolean {
  const [, setVersion] = useState(0)
  useEffect(() => {
    if (loaded.has(font)) return
    let live = true
    void loadFont(font).then(() => live && setVersion((v) => v + 1))
    return () => {
      live = false
    }
  }, [font])
  return loaded.has(font)
}
