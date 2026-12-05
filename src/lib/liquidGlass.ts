import { useEffect, type RefObject } from 'react'
import { useSettings } from '../state/settings'

/*
 * Liquid Glass as an edge lens (after srdavo/liquid-glass). Chrome accepts SVG filters in
 * backdrop-filter, so each surface displaces what is behind it through a map of its own shape:
 * neutral grey in the middle, and towards each edge red (x) and green (y) ramps that pull the
 * backdrop inwards, so the wallpaper bends round the rim like light through thick glass. The
 * red, green and blue channels are displaced by slightly different amounts for a hint of
 * chromatic aberration. Rims and shadows come from CSS (.material.liquid, the clock layers).
 */

const svgData = (markup: string) => `data:image/svg+xml,${encodeURIComponent(markup)}`

/** Displacement map for a rounded rectangle, `depth` px of lens round its edge. */
function rectMap(width: number, height: number, radius: number, depth: number): string {
  // The ramps start and end a little in from the corners, more so the rounder they are.
  const inset = (size: number) => (radius / size) * 15
  const ramp = (id: string, axis: 'x' | 'y', size: number, color: string) =>
    `<linearGradient id="${id}" ${axis}1="${Math.ceil(inset(size))}%" ${axis}2="${Math.floor(100 - inset(size))}%" ${axis === 'x' ? 'y1="0" y2="0"' : 'x1="0" x2="0"'}>` +
    `<stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#000"/></linearGradient>`
  return svgData(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
      `<defs>${ramp('x', 'x', width, '#f00')}${ramp('y', 'y', height, '#0f0')}</defs>` +
      `<rect width="100%" height="100%" fill="#808080"/>` +
      '<g style="filter:blur(2px)">' +
      '<rect width="100%" height="100%" fill="#000080"/>' +
      '<rect width="100%" height="100%" fill="url(#y)" style="mix-blend-mode:screen"/>' +
      '<rect width="100%" height="100%" fill="url(#x)" style="mix-blend-mode:screen"/>' +
      `<rect x="${depth}" y="${depth}" width="${Math.max(0, width - 2 * depth)}" height="${Math.max(0, height - 2 * depth)}" rx="${radius}" fill="#808080" style="filter:blur(${depth}px)"/>` +
      '</g></svg>',
  )
}

/**
 * The same kind of map for any shape, from `mask`'s alpha: ramps about `depth` px wide (in the
 * mask's pixels) pointing inwards from every edge. A PNG data URL.
 */
export function shapeMap(mask: HTMLCanvasElement, depth: number): string {
  // A map this smooth loses nothing when small, and its data URL stays short.
  const scale = Math.min(1, 480 / mask.width)
  const width = Math.max(3, Math.round(mask.width * scale))
  const height = Math.max(3, Math.round(mask.height * scale))
  const sigma = Math.max(1, (depth * scale) / 2)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.filter = `blur(${sigma}px)`
  ctx.drawImage(mask, 0, 0, width, height)
  const alpha = ctx.getImageData(0, 0, width, height).data
  const map = ctx.createImageData(width, height)
  const out = map.data
  // The softened edge's slope peaks near 0.4/sigma; scaled so that peak is a full ramp.
  const gain = (sigma * 2.5 * 127) / 255 / 2
  const a = (x: number, y: number) => alpha[(Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))) * 4 + 3]!
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      out[i] = 128 + gain * (a(x + 1, y) - a(x - 1, y))
      out[i + 1] = 128 + gain * (a(x, y + 1) - a(x, y - 1))
      out[i + 2] = 128
      out[i + 3] = 255
    }
  }
  ctx.putImageData(map, 0, 0)
  return canvas.toDataURL('image/png')
}

const CHANNELS =['1 0 0 0 0 0 0 0 0 0 0 0 0 0 0', '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0', '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0']

/**
 * A backdrop-filter that displaces through `map`, stretched over the element's box: a surface
 * changing size carries its lens along with it until the next map fits it exactly.
 */
export function lensBackdrop({ map, strength, blur, aberration = 2 }: { map: string; strength: number; blur: number; aberration?: number }): string {
  // Red bends most and blue least, each channel kept alone and then added back together.
  const passes = CHANNELS.map(
    (matrix, i) =>
      `<feDisplacementMap in="SourceGraphic" in2="map" scale="${strength + aberration * (2 - i)}" xChannelSelector="R" yChannelSelector="G"/>` +
      `<feColorMatrix values="${matrix} 0 0 0 1 0" result="c${i}"/>`,
  ).join('')
  const filter = svgData(
    '<svg xmlns="http://www.w3.org/2000/svg"><filter id="lens" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">' +
      `<feImage href="${map}" preserveAspectRatio="none" result="map"/>` +
      `${passes}<feBlend in="c0" in2="c1" mode="screen"/><feBlend in2="c2" mode="screen"/></filter></svg>`,
  )
  // The Glass Blur setting (--mat-blur) scales the frost, and past 100% adds plain frosting fast.
  const frost = (px: number) => `calc(${px}px * var(--mat-blur, 1) + max(0px, (var(--mat-blur, 1) - 1) * ${px * 10}px))`
  return `blur(${frost(blur / 2)}) url("${filter}#lens") blur(${frost(blur)}) brightness(1.1) saturate(1.5)`
}

/** Whether liquid glass is on: the app setting, and neither kind of reduced transparency. */
export function useLiquidEnabled(): boolean {
  const enabled = useSettings((s) => s.settings.appearance.liquid && !s.settings.appearance.reduceTransparency)
  return enabled && !matchMedia('(prefers-reduced-transparency: reduce)').matches
}

/**
 * Makes `ref`'s .material surface liquid glass while it is enabled, rebuilding its lens when its
 * size changes. With `press`, the lens deepens while it is held down; `frost` (px) blurs what is
 * behind more, for surfaces that must stay readable over anything. `lens` fixes the small or large
 * lens, which otherwise follows the size, for a surface that morphs between sizes.
 */
export function useLiquidGlass(
  ref: RefObject<HTMLElement | null>,
  { active = true, press = false, frost, lens }: { active?: boolean; press?: boolean; frost?: number; lens?: 'small' | 'large' } = {},
): void {
  const enabled = useLiquidEnabled() && active
  useEffect(() => {
    const el = ref.current
    if (!el || !enabled) return
    let pressed = false
    let built = ''
    let builtAt = 0
    let timer = 0
    const update = () => {
      const width = el.offsetWidth
      const height = el.offsetHeight
      if (!width || !height) return
      const corner = getComputedStyle(el).borderTopLeftRadius
      const short = Math.min(width, height)
      const radius = Math.min(corner.endsWith('%') ? (parseFloat(corner) / 100) * short : parseFloat(corner) || 0, short / 2)
      const key = `${width} ${height} ${radius} ${pressed}`
      if (key === built) return
      built = key
      builtAt = performance.now()
      // Small controls get a thinner, gentler lens, as in the original's icon button.
      const small = lens ? lens === 'small' : short < 80
      const depth = (small ? 5 : 10) / (pressed ? 0.7 : 1)
      const map = rectMap(width, height, radius, depth)
      el.style.setProperty('--lg-backdrop', lensBackdrop({ map, strength: small ? 40 : 100, blur: frost ?? (small ? 1 : 2) }))
    }
    const hold = (down: boolean) => () => {
      if (pressed === down) return
      pressed = down
      update()
    }
    const down = hold(true)
    const up = hold(false)

    el.classList.add('liquid')
    update()
    // The lens stretches with the surface, so while its size animates the map is redrawn only every
    // few frames (a new one costs the GPU a whole filter), and fits exactly once it settles.
    const onResize = () => {
      clearTimeout(timer)
      const wait = builtAt + 50 - performance.now()
      if (wait <= 0) update()
      else timer = window.setTimeout(update, wait)
    }
    const observer = new ResizeObserver(onResize)
    observer.observe(el)
    if (press) {
      el.addEventListener('pointerdown', down)
      el.addEventListener('pointerleave', up)
      window.addEventListener('pointerup', up)
    }
    return () => {
      observer.disconnect()
      clearTimeout(timer)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointerleave', up)
      window.removeEventListener('pointerup', up)
      el.classList.remove('liquid')
      el.style.removeProperty('--lg-backdrop')
    }
  }, [ref, enabled, press, frost, lens])
}
