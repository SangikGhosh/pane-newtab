export interface PageGrid {
  cols: number
  rows: number
}
export interface Placement {
  page: number
  dx: number
  dy: number
  /** Dropped in the page's exact middle: it stays there horizontally, whatever its saved column. */
  mid?: boolean
}
export interface Span {
  w: number
  h: number
}
export interface BoardItem {
  id: string
  span: Span
  saved?: Placement
  /** Always in the page's middle columns, whatever its saved column; only its page and row are kept. */
  centered?: boolean
}
export interface Placed {
  id: string
  page: number
  x: number
  y: number
  w: number
  h: number
  /**
   * Half a cell right of `x`, so an item that leaves an odd number of columns free still sits in the
   * exact middle; it then takes the column it overlaps too.
   */
  half?: boolean
}

type Cell = { x: number; y: number }
type Occupancy = Set<string>

const key = (page: number, x: number, y: number) => `${page}:${x}:${y}`

export function anchor(grid: PageGrid): Cell {
  return { x: Math.floor(grid.cols / 2), y: Math.floor(grid.rows / 2) }
}

export function toPlacement(page: number, x: number, y: number, grid: PageGrid, mid = false): Placement {
  const a = anchor(grid)
  return { page, dx: x - a.x, dy: y - a.y, ...(mid && { mid }) }
}

export function clampSpan(span: Span, grid: PageGrid): Span {
  return { w: Math.min(span.w, grid.cols), h: Math.min(span.h, grid.rows) }
}

/** The column that centres `span` on the page; exact when the free columns either side are even. */
export function centerX(span: Span, grid: PageGrid): number {
  return Math.floor((grid.cols - Math.min(span.w, grid.cols)) / 2)
}

/** Whether `span` needs the half-cell shift to sit in the page's exact middle. */
const needsHalf = (span: Span, grid: PageGrid) => (grid.cols - span.w) % 2 === 1

/** The columns a placed item takes: one more when it sits half a cell over. */
const taken = (p: Span & { half?: boolean }): Span => ({ w: p.w + (p.half ? 1 : 0), h: p.h })

function isFree(occupied: Occupancy, page: number, x: number, y: number, span: Span): boolean {
  for (let cx = x; cx < x + span.w; cx++) {
    for (let cy = y; cy < y + span.h; cy++) {
      if (occupied.has(key(page, cx, cy))) return false
    }
  }
  return true
}

function occupy(occupied: Occupancy, placed: Placed) {
  for (let cx = placed.x; cx < placed.x + taken(placed).w; cx++) {
    for (let cy = placed.y; cy < placed.y + placed.h; cy++) occupied.add(key(placed.page, cx, cy))
  }
}

function occupancyOf(placed: Placed[]): Occupancy {
  const occupied: Occupancy = new Set()
  for (const p of placed) occupy(occupied, p)
  return occupied
}

/** Nearest free top-left to the target on `page`, else the same search on following pages. */
function nearestFree(
  occupied: Occupancy,
  span: Span,
  page: number,
  target: Cell,
  grid: PageGrid,
): { page: number; x: number; y: number } {
  for (let p = page; ; p++) {
    let best: { x: number; y: number; score: number } | null = null
    for (let y = 0; y <= grid.rows - span.h; y++) {
      for (let x = 0; x <= grid.cols - span.w; x++) {
        if (!isFree(occupied, p, x, y, span)) continue
        const score = (x - target.x) ** 2 + (y - target.y) ** 2
        // Scan order is y then x, so strict `<` keeps the smaller y, then smaller x, on ties.
        if (!best || score < best.score) best = { x, y, score }
      }
    }
    if (best) return { page: p, x: best.x, y: best.y }
  }
}

export function resolveLayout(items: BoardItem[], grid: PageGrid): Placed[] {
  const a = anchor(grid)
  const occupied: Occupancy = new Set()
  const result = new Map<string, Placed>()
  const emit = (id: string, span: Span, spot: { page: number; x: number; y: number; half?: boolean }) => {
    const placed = { id, ...spot, ...span }
    occupy(occupied, placed)
    result.set(id, placed)
  }

  // A centred item is placed first, so nothing else can push it out of the middle.
  const ordered = [...items].sort((p, q) => Number(Boolean(q.centered)) - Number(Boolean(p.centered)))
  const savedOf = (item: BoardItem): Placement | undefined =>
    item.centered || item.saved?.mid ? { ...item.saved, page: item.saved?.page ?? 0, dy: item.saved?.dy ?? 0, dx: centerX(item.span, grid) - a.x } : item.saved

  const displaced: { item: BoardItem; span: Span; saved: Placement }[] = []
  for (const item of ordered) {
    const saved = savedOf(item)
    if (!saved) continue
    const span = clampSpan(item.span, grid)
    const x = a.x + saved.dx
    const y = a.y + saved.dy
    const half = Boolean(saved.mid && !item.centered && needsHalf(span, grid))
    const inside = x >= 0 && y >= 0 && x + span.w <= grid.cols && y + span.h <= grid.rows
    if (inside && isFree(occupied, saved.page, x, y, taken({ ...span, half }))) emit(item.id, span, { page: saved.page, x, y, ...(half && { half }) })
    else displaced.push({ item, span, saved })
  }

  displaced.sort((p, q) => p.saved.page - q.saved.page || p.saved.dy - q.saved.dy || p.saved.dx - q.saved.dx)
  for (const { item, span, saved } of displaced) {
    const target = {
      x: Math.min(Math.max(a.x + saved.dx, 0), grid.cols - span.w),
      y: Math.min(Math.max(a.y + saved.dy, 0), grid.rows - span.h),
    }
    emit(item.id, span, nearestFree(occupied, span, saved.page, target, grid))
  }

  for (const item of ordered) {
    if (savedOf(item)) continue
    const span = clampSpan(item.span, grid)
    emit(item.id, span, nearestFree(occupied, span, 0, a, grid))
  }

  return items.map((item) => result.get(item.id)!)
}

export function dropAt(
  others: Placed[],
  span: Span,
  page: number,
  x: number,
  y: number,
  grid: PageGrid,
): Omit<Placed, 'id'> {
  const clamped = clampSpan(span, grid)
  const spot = nearestFree(occupancyOf(others), clamped, page, { x, y }, grid)
  return { ...spot, ...clamped }
}

/** Within this many cells of the page's exact middle, a dragged item snaps to it. */
const MID_SNAP = 0.3

/** Whether an item whose left edge is `left` cells from the grid's is close enough to the middle to snap to it. */
export function nearMid(left: number, span: Span, grid: PageGrid): boolean {
  const { w } = clampSpan(span, grid)
  return w < grid.cols && Math.abs(left - (grid.cols - w) / 2) < MID_SNAP
}

/** An item dropped in the page's exact middle at row `y`, or null when something is in the way there. */
export function dropMid(others: Placed[], span: Span, page: number, y: number, grid: PageGrid): Omit<Placed, 'id'> | null {
  const clamped = clampSpan(span, grid)
  const half = needsHalf(clamped, grid)
  const spot = { page, x: centerX(clamped, grid), y: Math.min(Math.max(y, 0), grid.rows - clamped.h), ...clamped, ...(half && { half }) }
  return isFree(occupancyOf(others), page, spot.x, spot.y, taken(spot)) ? spot : null
}

/** Where a centred item dragged to row `y` lands: its middle columns, in the nearest row where they are free. */
export function dropCentered(others: Placed[], span: Span, page: number, y: number, grid: PageGrid): Omit<Placed, 'id'> {
  const clamped = clampSpan(span, grid)
  const x = centerX(clamped, grid)
  const occupied = occupancyOf(others)
  const last = grid.rows - clamped.h
  const row = Math.min(Math.max(y, 0), last)
  for (let d = 0; d <= last; d++) {
    for (const cy of [row - d, row + d]) {
      if (cy >= 0 && cy <= last && isFree(occupied, page, x, cy, clamped)) return { page, x, y: cy, ...clamped }
    }
  }
  // Every row is blocked there: it takes the row anyway and the items in the way move aside.
  return { page, x, y: row, ...clamped }
}

export function placeNew(
  others: Placed[],
  span: Span,
  page: number,
  grid: PageGrid,
  near: Cell = anchor(grid),
): { page: number; x: number; y: number } {
  return nearestFree(occupancyOf(others), clampSpan(span, grid), page, near, grid)
}

/** Items in `keep` stay where they are and the rest pack round them. */
export function tidyPage(placed: Placed[], page: number, grid: PageGrid, keep: readonly string[] = []): Map<string, Cell> {
  const a = anchor(grid)
  const occupied: Occupancy = new Set()
  for (const p of placed) if (p.page === page && keep.includes(p.id)) occupy(occupied, p)
  const onPage = placed
    .filter((p) => p.page === page && !keep.includes(p.id))
    .sort((p, q) => p.y - q.y || p.x - q.x)
    .map((p) => ({ ...p, ...clampSpan(p, grid) }))
  const totalWidth = onPage.reduce((sum, p) => sum + p.w, 0)
  const result = new Map<string, Cell>()
  let cursor = a.x - Math.floor(totalWidth / 2)
  for (const p of onPage) {
    const spot = nearestFree(occupied, p, page, { x: cursor, y: a.y }, grid)
    // The repack fragmented the page; leave every item where it is rather than overlap or leave the page.
    if (spot.page !== page) return new Map(onPage.map((q) => [q.id, { x: q.x, y: q.y }]))
    occupy(occupied, { ...p, ...spot })
    result.set(p.id, { x: spot.x, y: spot.y })
    cursor += p.w
  }
  return result
}

export function pageCount(placed: Placed[]): number {
  return placed.reduce((max, p) => Math.max(max, p.page + 1), 1)
}
