import { cssFont, FONTS, type DigitFont } from './fonts'

/*
 * Rounded display digits drawn as centre-line strokes in a 100-unit-tall box, in the manner
 * of the heavy rounded lock-screen numerals. Drawing them ourselves keeps the shape the same
 * on every system. Every clock font, these included, is drawn to a canvas, whose image then
 * masks the glass and feeds its light and shadow, so all layers match exactly.
 */

export const STROKE = 16

const GLYPHS: Record<string, { d: string; w: number }> = {
  '0': { w: 60, d: 'M8 30A22 22 0 0 1 52 30V70A22 22 0 0 1 8 70Z' },
  '1': { w: 40, d: 'M9 25L28 8V92' },
  '2': { w: 60, d: 'M9.5 29C9.5 16 19 8 30 8C42 8 51 16 51 28C51 38 45 45 37 53L9 92H52' },
  '3': { w: 60, d: 'M10 19C14 12 21 8 30 8C42 8 50 15 50 26C50 38 41 46 29 46C43 46 52 55 52 68C52 82 42 92 30 92C20 92 12 87 8 79' },
  '4': { w: 60, d: 'M41 92V8L8 65H52' },
  '5': { w: 60, d: 'M49 8H15L12 46C17 41 23 39 30 39C43 39 52 48 52 64C52 81 42 92 30 92C20 92 12 87 9 79' },
  '6': { w: 60, d: 'M46 13C42 10 36 8 31 8C17 8 8 21 8 46V70M8 70A22 22 0 1 0 52 70A22 22 0 1 0 8 70' },
  '7': { w: 60, d: 'M8 8H52L24 92' },
  '8': { w: 60, d: 'M9.5 28.5A20.5 20.5 0 1 0 50.5 28.5A20.5 20.5 0 1 0 9.5 28.5M8 70A22 22 0 1 0 52 70A22 22 0 1 0 8 70' },
  '9': { w: 60, d: 'M14 87C18 90 24 92 29 92C43 92 52 79 52 54V30M8 30A22 22 0 1 0 52 30A22 22 0 1 0 8 30' },
  // A stroke a hundredth of a unit long draws a round dot in both SVG and canvas.
  ':': { w: 28, d: 'M14 32v0.01M14 68v0.01' },
}

const GAP = 7

export interface GlyphRun {
  parts: { d: string; x: number }[]
  width: number
}

export function glyphRun(text: string, gap = GAP): GlyphRun {
  const parts: GlyphRun['parts'] = []
  let x = 0
  for (const char of text) {
    const glyph = GLYPHS[char]
    if (!glyph) continue
    if (parts.length) x += gap
    parts.push({ d: glyph.d, x })
    x += glyph.w
  }
  return { parts, width: x }
}

/*
 * Stencil digits, after the glass lock-screen clock: heavy, tall strokes split into separate
 * pieces by narrow cuts. Strokes have butt ends and are clipped to the 100-unit-tall box; each
 * cut erases a line CUT units wide. Corners are rounded afterwards (see drawDigits).
 */
const STENCIL_STROKE = 22
const CUT = 4.5
const STENCIL_GAP = 7

/** A cut straight across a curve, along the ray from (cx, cy) at `degrees` (clockwise from 3 o'clock). */
function radial(cx: number, cy: number, degrees: number): Cut {
  const a = (degrees * Math.PI) / 180
  return [cx + 4 * Math.cos(a), cy + 4 * Math.sin(a), cx + 42 * Math.cos(a), cy + 42 * Math.sin(a)]
}

type Cut = [x1: number, y1: number, x2: number, y2: number]
interface StencilGlyph {
  w: number
  /** Stroked. */
  d?: string
  /** Filled. */
  fill?: string
  cuts?: Cut[]
  /** Drawn turned half a turn: a 9 is a 6 upside down. */
  turned?: boolean
}

const SIX: StencilGlyph = {
  w: 74,
  d: 'M56.2 -12L15.45 48.47M11 63A26 26 0 1 1 63 63A26 26 0 1 1 11 63',
  cuts: [[2.77, 35.09, 32.61, 55.21], radial(37, 63, 45)],
}

const STENCIL: Record<string, StencilGlyph> = {
  '0': { w: 74, d: 'M11 37A26 26 0 0 1 63 37V63A26 26 0 0 1 11 63Z', cuts: [radial(37, 37, 225), radial(37, 63, 45)] },
  '1': { w: 44, d: 'M33 0V100', fill: 'M0 22L17.5 2V20L0 40Z' },
  '2': { w: 74, d: 'M11 37A26 26 0 1 1 56.23 54.49L7.57 108M22 89H74', cuts: [radial(37, 37, 235), [21.31, 112.6, 54.95, 75.62]] },
  '3': { w: 74, d: 'M11 30A26 19 0 1 1 37 49H30M37 51A26 19 0 1 1 12.57 76.5', cuts: [radial(37, 30, 235), [24, 66, 78, 40]] },
  '4': { w: 74, d: 'M51 0V100M48 -2L10 68M0 72H74', cuts: [[37.75, -10, 37.75, 90]] },
  '5': { w: 74, d: 'M11 0V54M24 11H72M12.57 56.79A26 24 0 1 1 12.57 73.21', cuts: [[24.25, -10, 24.25, 24], radial(37, 65, 125)] },
  '6': SIX,
  '7': { w: 74, d: 'M0 11H62M67.24 -12L16.2 105', cuts: [[51.86, -9.88, 35.86, 26.8]] },
  '8': {
    w: 74,
    d: 'M16 30A21 19 0 1 1 58 30A21 19 0 1 1 16 30M11 67A26 22 0 1 1 63 67A26 22 0 1 1 11 67',
    cuts: [radial(37, 30, 225), radial(37, 67, 45)],
  },
  '9': { ...SIX, turned: true },
  ':': { w: 26, fill: 'M1 27a12 12 0 1 0 24 0a12 12 0 1 0 -24 0M1 73a12 12 0 1 0 24 0a12 12 0 1 0 -24 0' },
}

function stencilDigits(text: string, gap: number): Digits {
  const parts: { glyph: StencilGlyph; x: number }[] = []
  let x = 0
  for (const char of text) {
    const glyph = STENCIL[char]
    if (!glyph) continue
    if (parts.length) x += gap
    parts.push({ glyph, x })
    x += glyph.w
  }
  return {
    width: x,
    round: 1,
    draw: (ctx, unit, left, top) => {
      for (const { glyph, x } of parts) {
        ctx.save()
        ctx.setTransform(unit, 0, 0, unit, left + x * unit, top)
        if (glyph.turned) {
          ctx.translate(glyph.w, 100)
          ctx.rotate(Math.PI)
        }
        ctx.beginPath()
        ctx.rect(-20, 0, glyph.w + 40, 100)
        ctx.clip()
        ctx.fillStyle = ctx.strokeStyle = '#fff'
        ctx.lineWidth = STENCIL_STROKE
        if (glyph.d) ctx.stroke(new Path2D(glyph.d))
        if (glyph.fill) ctx.fill(new Path2D(glyph.fill))
        ctx.globalCompositeOperation = 'destination-out'
        ctx.lineWidth = CUT
        for (const [x1, y1, x2, y2] of glyph.cuts ?? []) {
          ctx.beginPath()
          ctx.moveTo(x1, y1)
          ctx.lineTo(x2, y2)
          ctx.stroke()
        }
        ctx.restore()
      }
    },
  }
}

export const svgUrl = (markup: string) => `url("data:image/svg+xml,${encodeURIComponent(markup)}")`

/** Digits in one font, measured in units where the digits are 100 tall. */
export interface Digits {
  width: number
  /** Draws white digits with their top-left at (x, y), at `unit` px per unit. */
  draw: (ctx: CanvasRenderingContext2D, unit: number, x: number, y: number) => void
  /** Radius, in units, to round the drawn corners to. */
  round?: number
}

const measure = document.createElement('canvas').getContext('2d')!
const digitHeights = new Map<string, number>()

/**
 * `font` must already be loaded (see useFontReady), or the fallback font is measured.
 * `spacing` adds that many units between characters.
 */
export function measureDigits(font: DigitFont, text: string, spacing = 0): Digits {
  if (font === 'stencil') return stencilDigits(text, STENCIL_GAP + spacing)
  if (font === 'rounded') {
    const run = glyphRun(text, GAP + spacing)
    return {
      width: run.width,
      draw: (ctx, unit, x, y) => {
        ctx.save()
        ctx.setTransform(unit, 0, 0, unit, x, y)
        ctx.lineWidth = STROKE
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.strokeStyle = '#fff'
        for (const part of run.parts) {
          ctx.save()
          ctx.translate(part.x, 0)
          ctx.stroke(new Path2D(part.d))
          ctx.restore()
        }
        ctx.restore()
      },
    }
  }

  const spec = FONTS[font]
  measure.font = cssFont(spec, 100)
  measure.letterSpacing = '0px'
  let height = digitHeights.get(font)
  if (!height) {
    height = measure.measureText('0123456789').actualBoundingBoxAscent || 72
    digitHeights.set(font, height)
  }
  // Scale the font so its digits are 100 units tall, whatever its proportions.
  const scale = 100 / height
  measure.letterSpacing = `${spec.tracking * 100 + spacing / scale}px`
  const metrics = measure.measureText(text)
  const left = metrics.actualBoundingBoxLeft * scale
  return {
    width: (metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight) * scale,
    draw: (ctx, unit, x, y) => {
      const size = 100 * scale * unit
      ctx.font = cssFont(spec, size)
      ctx.letterSpacing = `${spec.tracking * size + spacing * unit}px`
      ctx.fillStyle = '#fff'
      ctx.fillText(text, x + left * unit, y + 100 * unit)
    },
  }
}

/** The digits in white on a transparent canvas of `width` × `height` px, `pad` units in from the edges. */
export function drawDigits(digits: Digits, width: number, height: number, pad: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const unit = width / (digits.width + pad * 2)
  const ctx = canvas.getContext('2d')!
  digits.draw(ctx, unit, pad * unit, pad * unit)
  const sigma = (digits.round ?? 0) * unit
  // Below a pixel the rounding wouldn't show.
  if (sigma >= 1) {
    // Blurring and then thresholding at half rounds every corner while straight edges stay put.
    const blurred = document.createElement('canvas')
    blurred.width = width
    blurred.height = height
    const bctx = blurred.getContext('2d', { willReadFrequently: true })!
    bctx.filter = `blur(${sigma}px)`
    bctx.drawImage(canvas, 0, 0)
    const image = bctx.getImageData(0, 0, width, height)
    // Steep enough that the new edge is about a pixel wide.
    const k = sigma * 2.5
    for (let i = 3; i < image.data.length; i += 4) image.data[i] = (image.data[i]! - 127.5) * k + 127.5
    ctx.putImageData(image, 0, 0)
  }
  return canvas
}
