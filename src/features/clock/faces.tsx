import { useId, useRef, type CSSProperties, type ReactNode } from 'react'
import { useLiquidGlass } from '../../lib/liquidGlass'
import type { ClockSize, ClockStyle, Settings } from '../../state/settings'
import { DigitArt } from './BigClock'
import { BOLD_PRESETS, parsePaint, type Paint } from './boldColours'
import { CITIES, cityList, format, hourText, inZone, pad2 } from './time'

type Clock = Settings['clock']
interface FaceProps {
  now: Date
  clock: Clock
  /** Settings thumbnails skip the refraction filter. */
  preview?: boolean
  size?: ClockSize
}

/*
 * Every face is an SVG drawn in a 100-unit square (wider or taller shapes extend one side),
 * so it scales to any size. Hands are re-drawn by the once-a-second tick, not animated,
 * which keeps an idle new tab from painting every frame.
 */

const INK = '#1c1c1e'
const SERIF = "'Iowan Old Style', 'Palatino Linotype', Georgia, 'Liberation Serif', 'Times New Roman', serif"
const QUARTERS = ['', '', '3', '', '', '6', '', '', '9', '', '', '12']
const HOURS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']

/** Point at `r` from the centre, `deg` clockwise from 12 o'clock. */
function polar(r: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180
  return [50 + r * Math.sin(a), 50 - r * Math.cos(a)]
}

const n = (v: number) => v.toFixed(2)

function ticks(outer: number, inner: number, keep: (i: number) => boolean, count = 60): string {
  let d = ''
  for (let i = 0; i < count; i++) {
    if (!keep(i)) continue
    const [x1, y1] = polar(outer, (i * 360) / count)
    const [x2, y2] = polar(inner, (i * 360) / count)
    d += `M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}`
  }
  return d
}

function dot(x: number, y: number, r: number): string {
  return `M${n(x - r)} ${n(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`
}

function angles(h: number, m: number, s: number) {
  return { hour: ((h % 12) + m / 60) * 30, minute: (m + s / 60) * 6, second: s * 6 }
}
type Angles = ReturnType<typeof angles>
const localAngles = (now: Date) => angles(now.getHours(), now.getMinutes(), now.getSeconds())

/** SVG ids must be unique per instance (the settings previews render every face). */
function useSvgId(): string {
  return `clk${useId().replace(/[^\w-]/g, '')}`
}

function Svg({ w = 100, h = 100, children }: { w?: number; h?: number; children: ReactNode }) {
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="block size-full" aria-hidden>
      {children}
    </svg>
  )
}

function Rot({ deg, children }: { deg: number; children: ReactNode }) {
  return <g transform={`rotate(${n(deg)} 50 50)`}>{children}</g>
}

/** A rounded hand from `tail` behind the centre to `reach` in front of it. */
function Hand({ deg, reach, tail = 0, width, color }: { deg: number; reach: number; tail?: number; width: number; color: string }) {
  return (
    <Rot deg={deg}>
      <line x1={50} y1={50 + tail} x2={50} y2={50 - reach} stroke={color} strokeWidth={width} strokeLinecap="round" />
    </Rot>
  )
}

function Orbit({ deg, r, size, color }: { deg: number; r: number; size: number; color: string }) {
  const [x, y] = polar(r, deg)
  return <circle cx={x} cy={y} r={size} fill={color} />
}

function Numerals({ labels, r, size, color, family, weight = 500 }: { labels: string[]; r: number; size: number; color: string; family?: string; weight?: number }) {
  return (
    <g fill={color} fontSize={size} fontWeight={weight} fontFamily={family} textAnchor="middle">
      {labels.map((label, i) => {
        if (!label) return null
        const [x, y] = polar(r, (i + 1) * 30)
        return (
          <text key={i} x={x} y={y} dy="0.36em">
            {label}
          </text>
        )
      })}
    </g>
  )
}

/* iOS: thin stem, rod-shaped hands, orange sweep hand. */
function IosHands({ a, seconds, ink = INK, cap = '#fff' }: { a: Angles; seconds: boolean; ink?: string; cap?: string }) {
  const accent = '#ff9500'
  return (
    <>
      {[
        [a.hour, 25],
        [a.minute, 9],
      ].map(([deg, reach]) => (
        <Rot key={reach} deg={deg!}>
          <line x1={50} y1={50} x2={50} y2={44} stroke={ink} strokeWidth={1.6} />
          <line x1={50} y1={44} x2={50} y2={reach} stroke={ink} strokeWidth={4} strokeLinecap="round" />
        </Rot>
      ))}
      <circle cx={50} cy={50} r={3} fill={ink} />
      {seconds && (
        <>
          <Hand deg={a.second} reach={44} tail={9} width={0.9} color={accent} />
          <circle cx={50} cy={50} r={2} fill={accent} />
        </>
      )}
      <circle cx={50} cy={50} r={0.8} fill={cap} />
    </>
  )
}

const IOS_MINOR = ticks(46.5, 43.5, (i) => i % 5 !== 0)
const IOS_MAJOR = ticks(46.5, 40.5, (i) => i % 5 === 0)

function IosDial({ now, clock, all }: FaceProps & { all: boolean }) {
  return (
    <Svg>
      <path d={IOS_MINOR} stroke="#bcbcc1" strokeWidth={0.7} strokeLinecap="round" />
      <path d={IOS_MAJOR} stroke={INK} strokeWidth={1.5} strokeLinecap="round" />
      {all ? <Numerals labels={HOURS} r={33} size={10.5} color={INK} /> : <Numerals labels={QUARTERS} r={31.5} size={15} color={INK} />}
      <IosHands a={localAngles(now)} seconds={clock.seconds} />
    </Svg>
  )
}

interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** A fill for `paint`: its colour, or a gradient across `box` at its CSS angle, with the gradient to define. */
function fillOf(id: string, paint: Paint, box: Box, ink: string): [string, ReactNode] {
  if (!paint.to) return [paint.from === 'ink' ? ink : paint.from, null]
  const a = (paint.angle * Math.PI) / 180
  const [dx, dy] = [Math.sin(a), -Math.cos(a)]
  // As in CSS, the gradient line runs through the centre, just long enough to reach the far corners.
  const half = (Math.abs(box.w * dx) + Math.abs(box.h * dy)) / 2
  const [cx, cy] = [box.x + box.w / 2, box.y + box.h / 2]
  const gradient = (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={n(cx - dx * half)} y1={n(cy - dy * half)} x2={n(cx + dx * half)} y2={n(cy + dy * half)}>
      <stop offset="0" stopColor={paint.from} />
      <stop offset="1" stopColor={paint.to} />
    </linearGradient>
  )
  return [`url(#${id})`, gradient]
}

function BoldDigital({ now, clock }: FaceProps) {
  const id = useSvgId()
  const hours = hourText(now.getHours(), clock.hour24)
  // At its natural width, as large as fits left of the date (about 0.62em a digit, 0.3em the dots).
  const fontSize = Math.min(62, 128 / ((hours.length + 2) * 0.62 + 0.3))
  // Clear glass or a thin frost shows the wallpaper, so ink and the date turn white there.
  const light = clock.boldPlate === 'adaptive' || clock.boldOpacity < 50
  const ink = light ? '#fff' : INK
  const [defaults] = BOLD_PRESETS
  // Hours end and minutes start either side of the dots, so their gap never depends on the font.
  const digit = fontSize * 0.62
  const hoursEnd = 14 + hours.length * digit
  const dotX = hoursEnd + fontSize * 0.15
  const minutesX = hoursEnd + fontSize * 0.3
  const dotR = fontSize * 0.09
  const [upper, lower] = [50 - fontSize * 0.13, 50 + fontSize * 0.17]
  const timeBox = { x: 14, y: 50 - fontSize * 0.36, w: minutesX + 2 * digit - 14, h: fontSize * 0.72 }
  const dotsBox = { x: dotX - dotR, y: upper - dotR, w: dotR * 2, h: lower - upper + dotR * 2 }
  const [timeFill, timeGradient] = fillOf(`${id}t`, parsePaint(clock.boldTime, defaults!.time), timeBox, ink)
  const [dotsFill, dotsGradient] = fillOf(`${id}d`, parsePaint(clock.boldDots, defaults!.dots), dotsBox, ink)
  const [dayFill, dayGradient] = fillOf(`${id}w`, parsePaint(clock.boldDay, defaults!.day), { x: 170, y: 27, w: 28, h: 12 }, ink)
  return (
    <Svg w={212}>
      <defs>
        {timeGradient}
        {dotsGradient}
        {dayGradient}
      </defs>
      <g fontSize={fontSize} fontWeight={800} letterSpacing={-1} fill={timeFill}>
        <text x={hoursEnd} y={50 + fontSize * 0.36} textAnchor="end">
          {hours}
        </text>
        <text x={minutesX} y={50 + fontSize * 0.36}>
          {pad2(now.getMinutes())}
        </text>
      </g>
      <g fill={dotsFill}>
        <circle cx={n(dotX)} cy={n(upper)} r={n(dotR)} />
        <circle cx={n(dotX)} cy={n(lower)} r={n(dotR)} />
      </g>
      <g textAnchor="end">
        <text x={198} y={38} fontSize={14} fontWeight={600} fill={dayFill}>
          {format(now, { weekday: 'short' })}
        </text>
        <text x={198} y={67} fontSize={30} fontWeight={700} fill={light ? '#fff' : INK}>
          {now.getDate()}
        </text>
        <text x={198} y={84} fontSize={11} fontWeight={500} fill={light ? 'rgb(255 255 255 / 0.75)' : '#8e8e93'}>
          {`${now.getFullYear()}.${pad2(now.getMonth() + 1)}`}
        </text>
      </g>
    </Svg>
  )
}

const WORLD_TICKS = ticks(47, 41, (i) => i % 5 === 0 && i % 15 !== 0)

function offsetLabel(minutes: number): string {
  const abs = Math.abs(minutes)
  return `${minutes < 0 ? '−' : '+'}${Math.floor(abs / 60)}${abs % 60 ? `:${pad2(abs % 60)}` : ''}HRS`
}

function World({ now, clock }: FaceProps) {
  return (
    <Svg w={212}>
      {cityList(clock.cities).map((id, i) => {
        const city = CITIES[id]!
        const zone = inZone(now, city.tz)
        const day = zone.h >= 6 && zone.h < 18
        const ink = day ? INK : '#fff'
        const cx = 26.5 + i * 53
        return (
          <g key={i}>
            <svg x={cx - 21} y={10} width={42} height={42} viewBox="0 0 100 100">
              <circle cx={50} cy={50} r={50} fill={day ? '#fff' : '#3a3a3c'} />
              <path d={WORLD_TICKS} stroke={ink} strokeWidth={2.4} strokeLinecap="round" opacity={0.55} />
              <Numerals labels={QUARTERS} r={34} size={17} color={ink} weight={600} />
              <IosHands a={angles(zone.h, zone.m, zone.s)} seconds={clock.seconds} ink={ink} cap={day ? '#fff' : '#3a3a3c'} />
            </svg>
            <g textAnchor="middle">
              <text x={cx} y={66} fontSize={8} fontWeight={600} fill="#fff">
                {city.name}
              </text>
              <text x={cx} y={77} fontSize={7.5} fill="#98989f">
                {zone.dayDiff < 0 ? 'Yesterday' : zone.dayDiff > 0 ? 'Tomorrow' : 'Today'}
              </text>
              <text x={cx} y={87} fontSize={7.5} fill="#98989f">
                {offsetLabel(zone.offset)}
              </text>
            </g>
          </g>
        )
      })}
    </Svg>
  )
}

/* Seven-segment digit in a 10 × 18 box; round caps leave a small gap at each joint. */
const SEGMENTS: Record<string, string> = {
  a: 'M2.4 1H7.6',
  b: 'M9 2.4V7.6',
  c: 'M9 10.4V15.6',
  d: 'M2.4 17H7.6',
  e: 'M1 10.4V15.6',
  f: 'M1 2.4V7.6',
  g: 'M2.4 9H7.6',
}
const DIGIT_SEGMENTS = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg']

function SevenSegment({ text, x, y }: { text: string; x: number; y: number }) {
  return (
    <>
      {[...text].map((char, i) => {
        const lit = DIGIT_SEGMENTS[Number(char)] ?? ''
        return (
          <g key={i} transform={`translate(${x + i * 26} ${y}) scale(2)`} strokeWidth={1.8} strokeLinecap="round" fill="none">
            {Object.entries(SEGMENTS).map(([segment, d]) => (
              <path key={segment} d={d} stroke={lit.includes(segment) ? '#2d3138' : 'rgb(45 49 56 / 0.07)'} />
            ))}
          </g>
        )
      })}
    </>
  )
}

function SoftDigital({ now, clock }: FaceProps) {
  const blink = clock.seconds && now.getSeconds() % 2 === 1
  return (
    <Svg>
      <SevenSegment text={hourText(now.getHours(), clock.hour24, true)} x={13} y={11} />
      <SevenSegment text={pad2(now.getMinutes())} x={13} y={53} />
      <text transform="translate(82 46) rotate(90)" textAnchor="middle" fontSize={9} fontWeight={600} letterSpacing={1.2} fill="#9aa1ac">
        {`${now.getDate()}, ${format(now, { month: 'short' }).toUpperCase()}`}
      </text>
      <rect x={75.5} y={78} width={13} height={6} rx={3} fill="#ff3b30" opacity={blink ? 0.25 : 1} />
    </Svg>
  )
}

const ROMAN_DOTS = Array.from({ length: 12 }, (_, i) => i)
  .filter((i) => i % 3 !== 0)
  .map((i) => dot(...polar(31, i * 30), 1.1))
  .join('')

function SoftRoman({ now, clock }: FaceProps) {
  const id = useSvgId()
  const a = localAngles(now)
  const accent = '#e5484d'
  return (
    <Svg>
      <defs>
        <filter id={id} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow in="SourceGraphic" dx="-2.2" dy="-2.2" stdDeviation="2.4" floodColor="#fff" floodOpacity="0.95" result="light" />
          <feDropShadow in="SourceGraphic" dx="2.6" dy="2.6" stdDeviation="2.8" floodColor="#9eacc2" floodOpacity="0.65" result="dark" />
          <feMerge>
            <feMergeNode in="dark" />
            <feMergeNode in="light" />
          </feMerge>
        </filter>
      </defs>
      <circle cx={50} cy={50} r={40} fill="#eceef2" filter={`url(#${id})`} />
      <path d={ROMAN_DOTS} fill="#b3bac5" />
      <Numerals labels={['', '', 'III', '', '', 'VI', '', '', 'IX', '', '', 'XII']} r={30.5} size={8.5} color="#4a505a" family={SERIF} weight={600} />
      <Hand deg={a.hour} reach={19} tail={4} width={3.2} color="#2f343c" />
      <Hand deg={a.minute} reach={30} tail={5} width={2.2} color="#2f343c" />
      {clock.seconds && <Hand deg={a.second} reach={34} tail={8} width={0.9} color={accent} />}
      <circle cx={50} cy={50} r={2.6} fill={clock.seconds ? accent : '#2f343c'} />
      <circle cx={50} cy={50} r={1} fill="#eceef2" />
    </Svg>
  )
}

function Serif({ now, clock }: FaceProps) {
  return (
    <Svg>
      <g textAnchor="middle" fontFamily={SERIF}>
        <text x={50} y={57} fontSize={34} fill="#fff" textLength={76} lengthAdjust="spacingAndGlyphs">
          {`${hourText(now.getHours(), clock.hour24, true)}:${pad2(now.getMinutes())}`}
        </text>
        <text x={50} y={75} fontSize={11.5} fontStyle="italic" fill="#9a9aa0">
          {format(now, { weekday: 'long' })}
        </text>
      </g>
    </Svg>
  )
}

const DOTS_BIG = [0, 3, 6, 9].map((i) => dot(...polar(39, i * 30), 3.4)).join('')
const DOTS_SMALL = [1, 2, 4, 5, 7, 8, 10, 11].map((i) => dot(...polar(39, i * 30), 1.9)).join('')

function Dots({ now, clock }: FaceProps) {
  const a = localAngles(now)
  return (
    <Svg>
      <path d={DOTS_SMALL} fill="#636366" />
      <path d={DOTS_BIG} fill="#fff" />
      <Hand deg={a.hour} reach={21} width={6} color="#fff" />
      <Hand deg={a.minute} reach={33} width={3.4} color="#ff453a" />
      {clock.seconds && <Hand deg={a.second} reach={37} tail={6} width={0.9} color="#8e8e93" />}
      <circle cx={50} cy={50} r={4} fill="#8e8e93" />
      <circle cx={50} cy={50} r={1.5} fill="#000" />
    </Svg>
  )
}

const STATION_MINOR = ticks(45, 41.5, (i) => i % 5 !== 0)
const STATION_MAJOR = ticks(45, 34, (i) => i % 5 === 0)

function Station({ now, clock }: FaceProps) {
  const a = localAngles(now)
  const red = '#e03a2f'
  return (
    <Svg>
      <path d={STATION_MINOR} stroke="#2a2a2a" strokeWidth={1} />
      <path d={STATION_MAJOR} stroke="#2a2a2a" strokeWidth={3} />
      <Rot deg={a.hour}>
        <polygon points="46.6,58 53.4,58 52.4,23 47.6,23" fill="#1f1f1f" />
      </Rot>
      <Rot deg={a.minute}>
        <polygon points="47.4,60 52.6,60 51.5,8 48.5,8" fill="#1f1f1f" />
      </Rot>
      {clock.seconds && (
        <Rot deg={a.second}>
          <line x1={50} y1={65} x2={50} y2={27} stroke={red} strokeWidth={1.2} />
          <circle cx={50} cy={23} r={4.4} fill={red} />
        </Rot>
      )}
      <circle cx={50} cy={50} r={1.7} fill={clock.seconds ? red : '#1f1f1f'} />
    </Svg>
  )
}

/* Lock-screen clock: the date over glass digits, straight on the wallpaper. */
function Lock({ now, clock, preview, size }: FaceProps) {
  const date = size === 'large' ? format(now, { weekday: 'long', month: 'long', day: 'numeric' }) : `${format(now, { weekday: 'short' })} ${now.getDate()}`
  return (
    <div className="lock-widget" data-size={size}>
      <div className="lock-widget-date">{date}</div>
      <div className="text-[0.62em]">
        <DigitArt text={`${hourText(now.getHours(), clock.hour24)}:${pad2(now.getMinutes())}`} font="rounded" variant="glass" refract={!preview} />
      </div>
    </div>
  )
}

/* 5 × 7 dot-matrix glyphs: the digits and the letters of the English weekday abbreviations. */
const GLYPHS: Record<string, string> = {
  '0': '.###. #...# #...# #...# #...# #...# .###.',
  '1': '..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.',
  '2': '.###. #...# ....# ...#. ..#.. .#... #####',
  '3': '##### ...#. ..#.. ...#. ....# #...# .###.',
  '4': '...#. ..##. .#.#. #..#. ##### ...#. ...#.',
  '5': '##### #.... ####. ....# ....# #...# .###.',
  '6': '..##. .#... #.... ####. #...# #...# .###.',
  '7': '##### ....# ...#. ..#.. .#... .#... .#...',
  '8': '.###. #...# #...# .###. #...# #...# .###.',
  '9': '.###. #...# #...# .#### ....# ...#. .##..',
  ':': '. . # . # . .',
  A: '.###. #...# #...# ##### #...# #...# #...#',
  D: '####. #...# #...# #...# #...# #...# ####.',
  E: '##### #.... #.... ####. #.... #.... #####',
  F: '##### #.... #.... ####. #.... #.... #....',
  H: '#...# #...# #...# ##### #...# #...# #...#',
  I: '.###. ..#.. ..#.. ..#.. ..#.. ..#.. .###.',
  M: '#...# ##.## #.#.# #.#.# #...# #...# #...#',
  N: '#...# ##..# #.#.# #..## #...# #...# #...#',
  O: '.###. #...# #...# #...# #...# #...# .###.',
  R: '####. #...# #...# ####. #.#.. #..#. #...#',
  S: '.#### #.... #.... .###. ....# ....# ####.',
  T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
  U: '#...# #...# #...# #...# #...# #...# .###.',
  W: '#...# #...# #...# #.#.# #.#.# ##.## #...#',
}

/** Lit and unlit dots of `text` as two path strings. */
function matrix(text: string, x: number, y: number, pitch: number, r: number): { on: string; off: string } {
  let on = ''
  let off = ''
  let column = 0
  for (const char of text) {
    const rows = (GLYPHS[char] ?? GLYPHS['0']!).split(' ')
    rows.forEach((row, ry) =>
      [...row].forEach((cell, rx) => {
        const d = dot(x + (column + rx) * pitch, y + ry * pitch, r)
        if (cell === '#') on += d
        else off += d
      }),
    )
    column += rows[0]!.length + 1
  }
  return { on, off }
}

const CREAM_INK = '#74463d'

function Matrix({ now, clock }: FaceProps) {
  const hours = matrix(hourText(now.getHours(), clock.hour24, true), 24, 13.6, 5.2, 2.05)
  const minutes = matrix(pad2(now.getMinutes()), 24, 55.2, 5.2, 2.05)
  return (
    <Svg>
      <path d={hours.off + minutes.off} fill="rgb(116 70 61 / 0.08)" />
      <path d={hours.on + minutes.on} fill={CREAM_INK} />
    </Svg>
  )
}

function MatrixLabel({ now, clock }: FaceProps) {
  const label = matrix(format(now, { weekday: 'short' }, 'en-US').toUpperCase(), 13, 14, 2.6, 1.05)
  const time = matrix(`${hourText(now.getHours(), clock.hour24, true)}:${pad2(now.getMinutes())}`, 9.2, 67.6, 3.4, 1.4)
  return (
    <Svg>
      <path d={label.on} fill="#c4614c" />
      <path d={time.off} fill="rgb(116 70 61 / 0.08)" />
      <path d={time.on} fill={CREAM_INK} />
    </Svg>
  )
}

function BoldHands({ now, clock }: FaceProps) {
  const a = localAngles(now)
  return (
    <Svg>
      <Hand deg={a.minute} reach={34} width={10} color="#cdb3a6" />
      <Hand deg={a.hour} reach={21} width={10} color="#5c3b33" />
      {clock.seconds && <Orbit deg={a.second} r={42} size={3.6} color="#e4573f" />}
    </Svg>
  )
}

const shortDate = (now: Date) => format(now, { weekday: 'short', month: 'short', day: 'numeric' })

function Pill({ now, clock }: FaceProps) {
  return (
    <Svg w={66} h={132}>
      <g textAnchor="middle" fontWeight={600}>
        <text x={33} y={29} fontSize={7.6} fill="#8d5d57">
          {shortDate(now)}
        </text>
        <text x={33} y={76} fontSize={40} fill="#6e443e">
          {hourText(now.getHours(), clock.hour24, true)}
        </text>
        <text x={33} y={114} fontSize={40} fill="#b07b70">
          {pad2(now.getMinutes())}
        </text>
      </g>
    </Svg>
  )
}

function Oval({ now, clock }: FaceProps) {
  return (
    <Svg w={150} h={86}>
      <g textAnchor="middle" fontWeight={600}>
        <text x={75} y={33} fontSize={10.5} fill="#8d5d57">
          {shortDate(now)}
        </text>
        <text x={75} y={67} fontSize={31} fill="#5a3a35">
          {`${hourText(now.getHours(), clock.hour24)}:${pad2(now.getMinutes())}`}
        </text>
      </g>
    </Svg>
  )
}

/* A 12-lobed "cookie": a circle whose radius ripples with the angle. */
const COOKIE = (() => {
  let d = ''
  for (let i = 0; i <= 240; i++) {
    const t = (i / 240) * 2 * Math.PI
    const r = 46 + 2.4 * Math.cos(12 * t)
    d += `${i ? 'L' : 'M'}${n(50 + r * Math.sin(t))} ${n(50 - r * Math.cos(t))}`
  }
  return `${d}Z`
})()

function Scallop({ now, clock }: FaceProps) {
  const id = useSvgId()
  const a = localAngles(now)
  return (
    <Svg>
      <defs>
        {/* Left to right along the bottom, so the date reads upright inside the edge. */}
        <path id={id} d="M20.6 67A34 34 0 0 0 79.4 67" />
      </defs>
      <path d={COOKIE} fill="#f3dccd" />
      <text fontSize={7.2} fontWeight={600} letterSpacing={0.4} fill="#9a6b58">
        <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">
          {`${format(now, { weekday: 'short' })} ${now.getDate()}`}
        </textPath>
      </text>
      <Hand deg={a.minute} reach={31} width={8} color="#c97352" />
      <Hand deg={a.hour} reach={20} width={8} color="#6b4436" />
      {clock.seconds && <Orbit deg={a.second} r={38} size={3.2} color="#8d914c" />}
    </Svg>
  )
}

export interface FaceMeta {
  name: string
  /** Size in widget units (one unit is the small square widget's side). */
  w: number
  h: number
  bg: string
  /** Corner radius in units, or 'round' for circles and capsules. */
  corner: number | 'round'
  /** Apple's continuous corners; Material shapes keep circular corners. */
  squircle?: boolean
  /** The background is the Bold style's plate setting instead of `bg`. */
  plate?: boolean
  Face: (props: FaceProps) => ReactNode
}

export const FACES: Record<ClockStyle, FaceMeta> = {
  lock: { name: 'Lock Screen', w: 2.12, h: 1, bg: 'transparent', corner: 0, Face: Lock },
  classic: { name: 'Classic', w: 1, h: 1, bg: '#fff', corner: 0.14, squircle: true, Face: (p) => <IosDial {...p} all={false} /> },
  'classic-round': { name: 'Round', w: 1, h: 1, bg: '#fff', corner: 'round', Face: (p) => <IosDial {...p} all /> },
  'bold-digital': { name: 'Bold', w: 2.12, h: 1, bg: '#fff', corner: 0.14, squircle: true, plate: true, Face: BoldDigital },
  world: { name: 'World', w: 2.12, h: 1, bg: '#1c1c1e', corner: 0.14, squircle: true, Face: World },
  'soft-digital': { name: 'Soft Digital', w: 1, h: 1, bg: '#eceef2', corner: 0.16, squircle: true, Face: SoftDigital },
  'soft-roman': { name: 'Soft Roman', w: 1, h: 1, bg: '#eceef2', corner: 0.16, squircle: true, Face: SoftRoman },
  serif: { name: 'Serif', w: 1, h: 1, bg: '#000', corner: 0.1, squircle: true, Face: Serif },
  dots: { name: 'Dots', w: 1, h: 1, bg: '#000', corner: 'round', Face: Dots },
  station: { name: 'Station', w: 1, h: 1, bg: '#fbeeea', corner: 'round', Face: Station },
  matrix: { name: 'Matrix', w: 1, h: 1, bg: '#f9ebe5', corner: 0.2, Face: Matrix },
  'matrix-label': { name: 'Matrix Day', w: 1, h: 1, bg: '#f9ebe5', corner: 0.2, Face: MatrixLabel },
  'bold-hands': { name: 'Bold Hands', w: 1, h: 1, bg: '#f4e4da', corner: 'round', Face: BoldHands },
  pill: { name: 'Pill', w: 0.66, h: 1.32, bg: '#f7e2d9', corner: 'round', Face: Pill },
  oval: { name: 'Capsule', w: 1.5, h: 0.86, bg: '#f7e2d9', corner: 'round', Face: Oval },
  scallop: { name: 'Cookie', w: 1, h: 1, bg: 'transparent', corner: 'round', Face: Scallop },
}

export { faceSize, faceSizes, faceSpan } from './spans'

/** A face sized by `unit`, a CSS length per widget unit. */
export function ClockFace({ style, unit, now, clock, preview, size }: FaceProps & { style: ClockStyle; unit: string }) {
  const { w, h, bg, corner, squircle, plate, Face } = FACES[style]
  const ref = useRef<HTMLDivElement>(null)
  const glass = !!plate && clock.boldPlate === 'adaptive'
  useLiquidGlass(ref, { active: glass, lens: 'large' })
  const radius = corner === 'round' ? 9999 : `calc(${corner} * ${unit}${squircle ? ' * var(--squircle)' : ''})`
  const surface = plate ? (glass ? ' plate-adaptive material glass-clear' : ' plate-frosted') : ''
  return (
    <div
      ref={ref}
      className={`clock${squircle ? ' squircle' : ''}${surface}`}
      data-clock={style}
      style={
        {
          width: `calc(${w} * ${unit})`,
          height: `calc(${h} * ${unit})`,
          background: plate ? undefined : bg,
          borderRadius: radius,
          fontSize: unit,
          ...(plate && { '--plate-opacity': clock.boldOpacity / 100 }),
        } as CSSProperties
      }
    >
      <Face now={now} clock={clock} preview={preview} size={size} />
    </div>
  )
}
