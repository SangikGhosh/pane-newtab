import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { lensBackdrop, shapeMap, useLiquidEnabled } from '../../lib/liquidGlass'
import { useSettings, type BigClockStyle, type Settings } from '../../state/settings'
import { fontFor, FONTS, useFontReady, type DigitFont } from './fonts'
import { drawDigits, measureDigits } from './glyphs'
import { LockWidgets, lockWidgetsLabel } from './LockWidgets'
import { format, hourText, pad2, useNow } from './time'

type Clock = Settings['clock']
interface FaceProps {
  now: Date
  clock: Clock
}

export const BIG_FACES: Record<BigClockStyle, { name: string; /** Size relative to the others. */ k: number; seconds?: boolean }> = {
  lockscreen: { name: 'Lock Screen', k: 0.82 },
  rounded: { name: 'Rounded', k: 1 },
  glass: { name: 'Liquid Glass', k: 1 },
  'rounded-glass': { name: 'Rounded Glass', k: 1 },
  flip: { name: 'Flip', k: 0.85, seconds: true },
  emboss: { name: 'Embossed', k: 1 },
}

const PAD = 16

export type DigitVariant = 'glass' | 'solid' | 'emboss'

const svgImage = (width: number, height: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`
const svgData = (markup: string) => `data:image/svg+xml,${encodeURIComponent(markup)}`
const image = (src: string, width: number, height: number, attrs = '') => `<image href="${src}" width="${width}" height="${height}" ${attrs}/>`

/*
 * Effects work on the digits' image in device pixels; `u` is pixels per digit unit (digits
 * are 100 units tall), so they keep their proportions at any size.
 */

/** A soft shadow that falls only outside the digits, so glass never looks dirty from within. */
const shadowFilter = (u: number, opacity: number) =>
  '<filter id="d" x="-10%" y="-20%" width="120%" height="140%">' +
  `<feGaussianBlur in="SourceAlpha" stdDeviation="${5 * u}" result="b"/><feOffset in="b" dy="${3 * u}" result="o"/>` +
  '<feComposite in="o" in2="SourceAlpha" operator="out" result="s"/>' +
  `<feFlood flood-color="#000" flood-opacity="${opacity}"/><feComposite in2="s" operator="in"/></filter>`

/*
 * Light inside thick glass, from the digits' alpha: a glow brightest at the edge that falls off
 * inward, a sharp highlight where light enters (top left), a softer one where it leaves, and
 * the glass's depth darkening the lower edges, which keeps it solid over bright wallpapers.
 */
const lightFilter = (u: number) =>
  '<filter id="l" x="-5%" y="-10%" width="110%" height="120%">' +
  `<feGaussianBlur in="SourceAlpha" stdDeviation="${4 * u}" result="b4"/>` +
  '<feComposite in="SourceAlpha" in2="b4" operator="arithmetic" k2="1" k3="-1" result="edge"/>' +
  `<feGaussianBlur in="SourceAlpha" stdDeviation="${1.1 * u}" result="b1"/>` +
  `<feOffset in="b1" dx="${1.8 * u}" dy="${2.6 * u}" result="tl"/>` +
  '<feComposite in="SourceAlpha" in2="tl" operator="arithmetic" k2="1" k3="-1" result="lit"/>' +
  `<feOffset in="b1" dx="${-1.3 * u}" dy="${-1.9 * u}" result="br"/>` +
  '<feComposite in="SourceAlpha" in2="br" operator="arithmetic" k2="1" k3="-1" result="exit"/>' +
  `<feOffset in="SourceAlpha" dx="${-2 * u}" dy="${-3 * u}"/><feGaussianBlur stdDeviation="${3 * u}" result="up"/>` +
  '<feComposite in="SourceAlpha" in2="up" operator="out" result="depth"/>' +
  '<feFlood flood-color="#000" flood-opacity="0.16"/><feComposite in2="depth" operator="in" result="shade"/>' +
  '<feFlood flood-color="#fff" flood-opacity="0.5"/><feComposite in2="edge" operator="in" result="glow"/>' +
  '<feFlood flood-color="#fff" flood-opacity="0.95"/><feComposite in2="lit" operator="in" result="hi"/>' +
  '<feFlood flood-color="#fff" flood-opacity="0.4"/><feComposite in2="exit" operator="in" result="lo"/>' +
  '<feMerge><feMergeNode in="shade"/><feMergeNode in="glow"/><feMergeNode in="lo"/><feMergeNode in="hi"/></feMerge></filter>'

/** A faint top-down sheen over the digits. */
const sheen = (src: string, width: number, height: number, u: number) =>
  `<linearGradient id="s" gradientUnits="userSpaceOnUse" x1="0" y1="${PAD * u}" x2="0" y2="${(PAD + 100) * u}">` +
  '<stop offset="0" stop-color="#fff" stop-opacity="0.16"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.02"/>' +
  '<stop offset="1" stop-color="#fff" stop-opacity="0.1"/></linearGradient>' +
  `<mask id="m">${image(src, width, height)}</mask><rect width="${width}" height="${height}" fill="url(#s)" mask="url(#m)"/>`

/*
 * Embossed digits are a raised piece of smoked acrylic: around the translucent body (a CSS
 * layer) go a rim lit on its top-facing edges and shaded on the others, a darker side wall
 * below and a contact shadow, with a soft bevel just inside the body.
 */
const embossFilter = (u: number) => {
  // Blurring the alpha and thresholding it at 0.1 grows the digits by about 1.3 units,
  // evenly, so curves stay round; the slope keeps the new edge about a pixel wide.
  const slope = Math.max(2, u / 0.175)
  const lit = (from: string, dy: number, color: string, opacity: number, blur: number, within: string, result: string) =>
    `<feOffset in="${from}" dy="${dy * u}"/><feGaussianBlur stdDeviation="${blur * u}" result="${result}-o"/>` +
    `<feComposite in="${within}" in2="${result}-o" operator="in" result="${result}-a"/>` +
    `<feFlood flood-color="${color}" flood-opacity="${opacity}"/><feComposite in2="${result}-a" operator="in" result="${result}"/>`
  return (
    '<filter id="e" x="-5%" y="-10%" width="110%" height="125%">' +
    `<feGaussianBlur in="SourceAlpha" stdDeviation="${u}"/>` +
    `<feComponentTransfer result="grown"><feFuncA type="linear" slope="${slope}" intercept="${-0.1 * slope}"/></feComponentTransfer>` +
    '<feComposite in="grown" in2="SourceAlpha" operator="out" result="ring"/>' +
    `<feGaussianBlur in="grown" stdDeviation="${2 * u}"/><feOffset dy="${3.5 * u}" result="drop"/>` +
    '<feFlood flood-color="#000" flood-opacity="0.38"/><feComposite in2="drop" operator="in"/><feComposite in2="grown" operator="out" result="shadow"/>' +
    `<feOffset in="grown" dy="${2.2 * u}"/><feComposite in2="grown" operator="out" result="wall"/>` +
    '<feFlood flood-color="#4e4e54"/><feComposite in2="wall" operator="in" result="side"/>' +
    '<feFlood flood-color="#a6a6ac"/><feComposite in2="ring" operator="in" result="rim"/>' +
    // Rim pixels with the digit just below them face up, toward the light.
    lit('SourceAlpha', -2, '#fff', 0.85, 0.8, 'ring', 'rimHi') +
    lit('SourceAlpha', 2, '#000', 0.32, 0.8, 'ring', 'rimLo') +
    // The bevel: a thin highlight along the body's top edges and shade along its bottom ones.
    `<feOffset in="SourceAlpha" dy="${1.4 * u}" result="down"/><feComposite in="SourceAlpha" in2="down" operator="out" result="top"/>` +
    lit('top', 0, '#fff', 0.3, 0.45, 'SourceAlpha', 'hi') +
    `<feOffset in="SourceAlpha" dy="${-1.8 * u}" result="up"/><feComposite in="SourceAlpha" in2="up" operator="out" result="bottom"/>` +
    lit('bottom', 0, '#000', 0.3, 0.8, 'SourceAlpha', 'lo') +
    '<feMerge><feMergeNode in="shadow"/><feMergeNode in="side"/><feMergeNode in="rim"/><feMergeNode in="rimHi"/>' +
    '<feMergeNode in="rimLo"/><feMergeNode in="lo"/><feMergeNode in="hi"/></feMerge></filter>'
  )
}

/**
 * Large digits in any clock font, drawn once per minute (and on resize) to a canvas whose
 * image masks the glass or solid body and feeds the light and shadow layers. Glass digits
 * bend the wallpaper round their strokes (see liquidGlass.ts) unless `refract` is off (previews).
 */
export function DigitArt({ text, font, variant, refract = false }: { text: string; font: DigitFont; variant: DigitVariant; refract?: boolean }) {
  const ready = useFontReady(font)
  const boxRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const shadowRef = useRef<HTMLDivElement>(null)
  const lightRef = useRef<HTMLDivElement>(null)
  const lens = useLiquidEnabled() && refract && variant === 'glass'
  // Until the font has loaded, reserve roughly the right width and draw nothing.
  // Embossed rims add width around each character, so the characters move apart to keep a gap.
  const digits = ready ? measureDigits(font, text, variant === 'emboss' ? 4 : 0) : null
  const width = digits?.width ?? text.length * 62

  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box || !digits) return
    let timer = 0
    let painted = ''
    let generation = 0

    const paint = () => {
      const w = box.offsetWidth
      const h = box.offsetHeight
      if (!w || !h || `${w}x${h}` === painted) return
      painted = `${w}x${h}`
      const dpr = Math.min(2, devicePixelRatio || 1)
      const W = Math.round(w * dpr)
      const H = Math.round(h * dpr)
      const canvas = drawDigits(digits, W, H, PAD)
      const src = canvas.toDataURL('image/png')
      const u = W / (digits.width + PAD * 2)
      const shadow = svgData(svgImage(W, H, `<defs>${shadowFilter(u, variant === 'glass' ? 0.3 : 0.2)}</defs>${image(src, W, H, 'filter="url(#d)"')}`))
      const light =
        variant === 'glass'
          ? svgData(svgImage(W, H, `<defs>${lightFilter(u)}</defs>${sheen(src, W, H, u)}${image(src, W, H, 'filter="url(#l)"')}`))
          : variant === 'emboss'
            ? svgData(svgImage(W, H, `<defs>${embossFilter(u)}</defs>${image(src, W, H, 'filter="url(#e)"')}`))
            : null
      // The lens follows the strokes: about 8 units of ramp, bending up to 9 units in.
      const map = lens ? shapeMap(canvas, 8 * u) : null
      const run = ++generation
      // Every layer is decoded before any is shown, so all change in the same frame: never new
      // digits under the old light for a frame, which flashes them faded.
      const ready = [src, shadow, light, map].flatMap((url) => {
        if (!url) return []
        const img = new Image()
        img.src = url
        return [img.decode().catch(() => {})]
      })
      void Promise.all(ready).then(() => {
        if (run !== generation) return
        bodyRef.current?.style.setProperty('mask-image', `url(${src})`)
        if (map) bodyRef.current?.style.setProperty('--lg-backdrop', lensBackdrop({ map, strength: (18 * u) / dpr, blur: 2 }))
        else bodyRef.current?.style.removeProperty('--lg-backdrop')
        shadowRef.current?.style.setProperty('background-image', `url("${shadow}")`)
        if (light) lightRef.current?.style.setProperty('background-image', `url("${light}")`)
      })
    }

    paint()
    // Every layer stretches to the box, so while it is resized the old drawing scales along and
    // is redrawn sharp once the size settles, not on every frame.
    const observer = new ResizeObserver(() => {
      clearTimeout(timer)
      timer = window.setTimeout(paint, 120)
    })
    observer.observe(box)
    return () => {
      observer.disconnect()
      clearTimeout(timer)
      generation++
    }
    // `digits` is rebuilt every render; font, text and readiness are what change it.
  }, [font, text, ready, variant, lens])

  return (
    <div ref={boxRef} className={`big-digits is-${variant}`} style={{ width: `${(width + PAD * 2) / 100}em`, height: `${(100 + PAD * 2) / 100}em`, margin: `${-PAD / 100}em` }}>
      <div ref={bodyRef} className="big-digits-body" />
      <div ref={shadowRef} />
      {variant !== 'solid' && <div ref={lightRef} />}
    </div>
  )
}

function DateLine({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`big-date ${className}`}>{children}</div>
}

const longDate = (now: Date) => format(now, { weekday: 'long', month: 'long', day: 'numeric' })
// Apple's lock-screen form, without the comma: “Thu Apr 23”.
const shortDate = (now: Date) => `${format(now, { weekday: 'short' })} ${format(now, { month: 'short' })} ${now.getDate()}`
const boardDate = (now: Date) => `${format(now, { weekday: 'short' })} · ${format(now, { month: 'short' })} ${now.getDate()}`.toUpperCase()

/**
 * One split-flap card. When the value changes, the old top half folds down and the new
 * bottom half lands, revealing the new top that was already underneath.
 */
function FlipCard({ value, className = '', children }: { value: string; className?: string; children?: ReactNode }) {
  const [settled, setSettled] = useState(value)
  const flipping = settled !== value
  return (
    <div className={`flip ${className}`}>
      <div className="flip-half flip-top">
        <span>{value}</span>
      </div>
      <div className="flip-half flip-bottom">
        <span>{flipping ? settled : value}</span>
      </div>
      {flipping && (
        <>
          <div key={`out-${value}`} className="flip-half flip-top flip-out">
            <span>{settled}</span>
          </div>
          <div key={`in-${value}`} className="flip-half flip-bottom flip-in" onAnimationEnd={() => setSettled(value)}>
            <span>{value}</span>
          </div>
        </>
      )}
      {children}
    </div>
  )
}

function Flip({ now, clock }: FaceProps) {
  const hours = now.getHours()
  // Flip cards are text, so Pane's own fonts, which are drawn, fall back to SF Pro.
  const font = fontFor('flip', clock.font)
  const spec = FONTS[FONTS[font].family ? font : 'sf']
  const cardFont: CSSProperties = { fontFamily: spec.family, fontWeight: spec.weight }
  return (
    <>
      {clock.showDate && <DateLine className="big-date-board">{boardDate(now)}</DateLine>}
      <div className="flex gap-[0.08em]" style={cardFont}>
        <FlipCard value={hourText(hours, clock.hour24, true)}>{!clock.hour24 && <span className="flip-tag">{hours < 12 ? 'AM' : 'PM'}</span>}</FlipCard>
        <FlipCard value={pad2(now.getMinutes())}>{clock.seconds && <span className="flip-seconds">{pad2(now.getSeconds())}</span>}</FlipCard>
      </div>
    </>
  )
}

const time = (now: Date, clock: Clock) => `${hourText(now.getHours(), clock.hour24)}:${pad2(now.getMinutes())}`

function BigClockFace({ style, now, clock, preview }: FaceProps & { style: BigClockStyle; preview: boolean }) {
  if (style === 'flip') return <Flip now={now} clock={clock} />
  const font = fontFor(style, clock.font)
  const text = time(now, clock)
  switch (style) {
    case 'lockscreen':
    case 'rounded':
      return (
        <>
          {clock.showDate && <DateLine className="big-date-digits">{longDate(now)}</DateLine>}
          <DigitArt text={text} font={font} variant="solid" />
          {style === 'lockscreen' && clock.widgets && <LockWidgets now={now} clock={clock} />}
        </>
      )
    case 'glass':
      return (
        <>
          {clock.showDate && <DateLine className="big-date-digits">{shortDate(now)}</DateLine>}
          <DigitArt text={text} font={font} variant="glass" refract={!preview} />
        </>
      )
    case 'rounded-glass':
      return (
        <>
          {clock.showDate && <DateLine className="big-date-digits">{longDate(now)}</DateLine>}
          <DigitArt text={text} font={font} variant="glass" refract={!preview} />
        </>
      )
    case 'emboss':
      return (
        <>
          {clock.showDate && <DateLine className="big-date-emboss big-date-digits">{shortDate(now)}</DateLine>}
          <DigitArt text={text} font={font} variant="emboss" />
        </>
      )
  }
}

/** A large face at a given font size; every part is sized in em. */
export function BigClockView({ style, now, clock, fontSize, preview = false }: FaceProps & { style: BigClockStyle; fontSize: string; preview?: boolean }) {
  return (
    <div className="big-clock" data-big={style} style={{ fontSize }}>
      <BigClockFace style={style} now={now} clock={clock} preview={preview} />
    </div>
  )
}

/** Simple mode: the page shows only the wallpaper and this clock. */
export function SimpleClock() {
  const clock = useSettings((s) => s.settings.clock)
  const face = BIG_FACES[clock.bigStyle]
  const now = useNow(clock.seconds && !!face.seconds)
  const widgets = clock.bigStyle === 'lockscreen' && clock.widgets ? `. ${lockWidgetsLabel(now, clock)}` : ''
  return (
    <div role="img" aria-label={`Clock, ${format(now, { hour: 'numeric', minute: '2-digit', hour12: !clock.hour24 })}${widgets}`} className="-translate-y-[3vh]">
      <BigClockView style={clock.bigStyle} now={now} clock={clock} fontSize={`calc(min(17vw, 30vh) * ${(face.k * clock.bigSize) / 100})`} />
    </div>
  )
}
