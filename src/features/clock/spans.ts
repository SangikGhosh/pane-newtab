import type { ClockSize, ClockStyle } from '../../state/settings'

type CellSpan = [columns: number, rows: number]

/** Grid cells each face covers, like a home-screen widget: the medium size and any other sizes it comes in. */
const SPANS: Record<ClockStyle, { span: CellSpan; sizes?: Partial<Record<Exclude<ClockSize, 'medium'>, CellSpan>> }> = {
  lock: { span: [4, 2], sizes: { small: [2, 1], large: [6, 3] } },
  classic: { span: [2, 2] },
  'classic-round': { span: [2, 2] },
  'bold-digital': { span: [4, 2] },
  world: { span: [4, 2] },
  'soft-digital': { span: [2, 2] },
  'soft-roman': { span: [2, 2] },
  serif: { span: [2, 2] },
  dots: { span: [2, 2] },
  station: { span: [2, 2] },
  matrix: { span: [2, 2] },
  'matrix-label': { span: [2, 2] },
  'bold-hands': { span: [2, 2] },
  pill: { span: [2, 2] },
  oval: { span: [2, 1] },
  scallop: { span: [2, 2] },
}

const spansOf = (style: ClockStyle): Partial<Record<ClockSize, CellSpan>> => ({ medium: SPANS[style].span, ...SPANS[style].sizes })

/** The sizes `style` comes in that fit a grid `columns` wide, smallest first. */
export function faceSizes(style: ClockStyle, columns: number): ClockSize[] {
  const spans = spansOf(style)
  return (['small', 'medium', 'large'] as const).filter((size) => size === 'medium' || (spans[size] && spans[size][0] <= columns))
}

/** The size shown: the one chosen, or medium where the face or the grid has no room for it. */
export function faceSize(style: ClockStyle, size: ClockSize, columns: number): ClockSize {
  return faceSizes(style, columns).includes(size) ? size : 'medium'
}

/** Grid cells covered at that size. */
export function faceSpan(style: ClockStyle, size: ClockSize, columns: number): [number, number] {
  const [c, r] = spansOf(style)[faceSize(style, size, columns)]!
  return [Math.min(c, columns), r]
}
