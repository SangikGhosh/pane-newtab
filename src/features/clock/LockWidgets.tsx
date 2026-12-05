import { useId } from 'react'
import type { Settings } from '../../state/settings'
import { CITIES, cityList, format, inZone } from './time'

/*
 * Round lock-screen widgets under the large clock, drawn in the clock's tint like the iOS
 * ones: a month gauge, the first two world-clock cities and day, week and year rings. All of
 * it comes from the clock, so nothing leaves the device.
 */

const TRACK = 0.3

/** Fraction of today gone, from 0 to 1. */
function dayFraction(now: Date): number {
  return (now.getHours() * 60 + now.getMinutes()) / 1440
}

/** Short city code: initials for names of several words, else the first three letters. */
function cityCode(name: string): string {
  const words = name.split(/[\s-]+/)
  return (words.length > 1 ? words.map((w) => w[0]).join('') : name.slice(0, 3)).toUpperCase()
}

/** Months as a gauge open at the bottom, its dot at today, with the date inside. */
function MonthGauge({ now }: { now: Date }) {
  const mask = useId()
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const fraction = (now.getDate() - 1 + dayFraction(now)) / days
  // The arc runs clockwise from 135° (bottom left) through the top to 405° (bottom right).
  const angle = ((135 + 270 * fraction) * Math.PI) / 180
  const dot = { x: 50 + 40 * Math.cos(angle), y: 50 + 40 * Math.sin(angle) }
  return (
    <svg viewBox="0 0 100 100">
      <mask id={mask}>
        <rect width={100} height={100} fill="#fff" />
        <circle cx={dot.x} cy={dot.y} r={11} />
      </mask>
      <path d="M21.72 78.28A40 40 0 1 1 78.28 78.28" fill="none" stroke="currentColor" strokeWidth={8} strokeLinecap="round" opacity={TRACK} mask={`url(#${mask})`} />
      <circle cx={dot.x} cy={dot.y} r={6.5} fill="currentColor" />
      <text x={50} y={61} fontSize={34} fontWeight={600} textAnchor="middle">
        {now.getDate()}
      </text>
      <text x={50} y={88} fontSize={13} fontWeight={700} textAnchor="middle" letterSpacing={0.5}>
        {format(now, { month: 'short' }).toUpperCase()}
      </text>
    </svg>
  )
}

/** A world clock: a dial with hands, darker at night there, and the city's code. */
function CityDial({ id, now }: { id: string; now: Date }) {
  const city = CITIES[id]!
  const { h, m } = inZone(now, city.tz)
  const hour = (((h % 12) + m / 60) * 30 * Math.PI) / 180
  const minute = (m * 6 * Math.PI) / 180
  const hand = (angle: number, length: number) => `M50 50L${50 + length * Math.sin(angle)} ${50 - length * Math.cos(angle)}`
  return (
    <svg viewBox="0 0 100 100">
      <circle cx={50} cy={50} r={47} fill="currentColor" opacity={h < 6 || h >= 18 ? 0.34 : 0.16} />
      {/* No mark at 6, where the city's code goes. */}
      {Array.from({ length: 12 }, (_, i) =>
        i === 6 ? null : (
          <circle key={i} cx={50 + 39 * Math.sin((i * Math.PI) / 6)} cy={50 - 39 * Math.cos((i * Math.PI) / 6)} r={i % 3 ? 1.8 : 3} fill="currentColor" opacity={0.7} />
        ),
      )}
      <text x={50} y={86} fontSize={13} fontWeight={700} textAnchor="middle" letterSpacing={0.5}>
        {cityCode(city.name)}
      </text>
      <path d={hand(hour, 18)} stroke="currentColor" strokeWidth={7} strokeLinecap="round" />
      <path d={hand(minute, 31)} stroke="currentColor" strokeWidth={4.5} strokeLinecap="round" />
      <circle cx={50} cy={50} r={5} fill="currentColor" />
    </svg>
  )
}

/** Concentric rings filling clockwise from the top: today, this week (from Monday) and this year. */
function TimeRings({ now }: { now: Date }) {
  const day = dayFraction(now)
  const year = now.getFullYear()
  const start = new Date(year, 0, 1).getTime()
  const rings = [
    { r: 42, fraction: day },
    { r: 30, fraction: (((now.getDay() + 6) % 7) + day) / 7 },
    { r: 18, fraction: (now.getTime() - start) / (new Date(year + 1, 0, 1).getTime() - start) },
  ]
  return (
    <svg viewBox="0 0 100 100">
      {rings.map(({ r, fraction }) => {
        const length = 2 * Math.PI * r
        return (
          <g key={r} fill="none" stroke="currentColor" strokeWidth={9}>
            <circle cx={50} cy={50} r={r} opacity={TRACK} />
            <circle cx={50} cy={50} r={r} strokeLinecap="round" strokeDasharray={`${fraction * length} ${length}`} transform="rotate(-90 50 50)" />
          </g>
        )
      })}
    </svg>
  )
}

export function LockWidgets({ now, clock }: { now: Date; clock: Settings['clock'] }) {
  const [first = 'cupertino', second = 'tokyo'] = cityList(clock.cities)
  return (
    <div className="lock-gadgets">
      <MonthGauge now={now} />
      <CityDial id={first} now={now} />
      <CityDial id={second} now={now} />
      <TimeRings now={now} />
    </div>
  )
}

/** What the widgets show, for the clock's accessible label. */
export function lockWidgetsLabel(now: Date, clock: Settings['clock']): string {
  const times = cityList(clock.cities)
    .slice(0, 2)
    .map((id) => {
      const city = CITIES[id]!
      return `${city.name} ${format(new Date(now.getTime() + inZone(now, city.tz).offset * 60_000), { hour: 'numeric', minute: '2-digit', hour12: !clock.hour24 })}`
    })
  return times.join(', ')
}
