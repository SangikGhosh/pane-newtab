/**
 * The Bold clock's colours. A paint is stored as a string: `ink` (near black, white on clear glass),
 * a colour (`#rrggbb`), or a gradient (`#rrggbb #rrggbb angle`, the angle as in CSS: 90 runs left to right).
 */

export interface Paint {
  from: string
  /** Set for a gradient. */
  to?: string
  angle: number
}

export interface BoldColours {
  time: string
  dots: string
  day: string
}

export interface BoldPreset extends BoldColours {
  name: string
}

export const BOLD_INK = '#1c1c1e'

const HEX = /^#[0-9a-f]{6}$/i

export function parsePaint(value: string, fallback: string): Paint {
  const [from = '', to, angle, extra] = value.trim().split(/\s+/)
  if (extra === undefined) {
    if (to === undefined && (from === 'ink' || HEX.test(from))) return { from: from.toLowerCase(), angle: 0 }
    const degrees = Number(angle)
    if (HEX.test(from) && to && HEX.test(to) && angle && Number.isFinite(degrees)) {
      return { from: from.toLowerCase(), to: to.toLowerCase(), angle: ((Math.round(degrees) % 360) + 360) % 360 }
    }
  }
  return parsePaint(fallback, 'ink')
}

export function formatPaint({ from, to, angle }: Paint): string {
  return to ? `${from} ${to} ${angle}` : from
}

/** A colour for a colour input or a CSS background: ink as its near black. */
export const hexOf = (colour: string) => (colour === 'ink' ? BOLD_INK : colour)

export function cssPaint({ from, to, angle }: Paint): string {
  return to ? `linear-gradient(${angle}deg, ${from}, ${to})` : hexOf(from)
}

/** The first is the default. */
export const BOLD_PRESETS: BoldPreset[] = [
  { name: 'Classic Red', time: 'ink', dots: '#ff453a', day: '#ff453a' },
  { name: 'Raspberry', time: 'ink', dots: '#f2326e', day: '#f2326e' },
  { name: 'Violet', time: 'ink', dots: '#7b2fc1', day: '#7b2fc1' },
  { name: 'Emerald', time: 'ink', dots: '#13a36b', day: '#13a36b' },
  { name: 'Amber', time: 'ink', dots: '#f0a020', day: '#f0a020' },
  { name: 'Sunset Flame', time: 'ink', dots: '#ff512f #dd2476 180', day: '#ff512f #dd2476 135' },
  { name: 'Electric Aurora', time: 'ink', dots: '#00c6ff #7b2ff7 180', day: '#00c6ff #7b2ff7 135' },
  { name: 'Flame', time: '#ff512f #dd2476 135', dots: 'ink', day: '#ff512f #dd2476 135' },
  { name: 'Ocean', time: '#00c6ff #0072ff 135', dots: '#00c6ff #0072ff 180', day: '#0a84ff' },
  { name: 'Citrus', time: '#f7b733 #fc4a1a 135', dots: '#f7b733 #fc4a1a 180', day: '#fc4a1a' },
  { name: 'Cobalt', time: '#0a64ff', dots: 'ink', day: '#0a64ff' },
  { name: 'Graphite', time: 'ink', dots: 'ink', day: '#8e8e93' },
]

export const SOLIDS: { name: string; value: string }[] = [
  { name: 'Ink', value: 'ink' },
  { name: 'Graphite', value: '#8e8e93' },
  { name: 'Red', value: '#ff453a' },
  { name: 'Raspberry', value: '#f2326e' },
  { name: 'Orange', value: '#ff7a00' },
  { name: 'Amber', value: '#f0a020' },
  { name: 'Emerald', value: '#13a36b' },
  { name: 'Teal', value: '#00a6b8' },
  { name: 'Cobalt', value: '#0a64ff' },
  { name: 'Violet', value: '#7b2fc1' },
]

export const GRADIENTS: { name: string; from: string; to: string }[] = [
  { name: 'Sunset Flame', from: '#ff512f', to: '#dd2476' },
  { name: 'Electric Aurora', from: '#00c6ff', to: '#7b2ff7' },
  { name: 'Ocean', from: '#00c6ff', to: '#0072ff' },
  { name: 'Citrus', from: '#f7b733', to: '#fc4a1a' },
  { name: 'Neon', from: '#f72585', to: '#7209b7' },
  { name: 'Mint', from: '#2ecf8f', to: '#00a6b8' },
  { name: 'Graphite', from: '#5b5b60', to: '#1c1c1e' },
]
