export interface PageGrid {
  cols: number
  rows: number
}
export interface Placement {
  page: number
  dx: number
  dy: number
}
export interface Span {
  w: number
  h: number
}
export interface BoardItem {
  id: string
  span: Span
  saved?: Placement
}
export interface Placed {
  id: string
  page: number
  x: number
  y: number
  w: number
  h: number
}

type Cell = { x: number; y: number }
type Occupancy = Set<string>

const key = (page: number, x: number, y: number) => `${page}:${x}:${y}`

export function anchor(grid: PageGrid): Cell {
  return { x: Math.floor(grid.cols / 2), y: Math.floor(grid.rows / 2) }
}

export function toPlacement(page: number, x: number, y: number, grid: PageGrid): Placement {
  const a = anchor(grid)
  return { page, dx: x - a.x, dy: y - a.y }
}

export function clampSpan(span: Span, grid: PageGrid): Span {
  return { w: Math.min(span.w, grid.cols), h: Math.min(span.h, grid.rows) }
}

function isFree(occupied: Occupancy, page: number, x: number, y: number, span: Span): boolean {
  for (let cx = x; cx < x + span.w; cx++) {
    for (let cy = y; cy < y + span.h; cy++) {
      if (occupied.has(key(page, cx, cy))) return false
    }
  }
  return true
}

function occupy(occupied: Occupancy, placed: Placed) {
  for (let cx = placed.x; cx < placed.x + placed.w; cx++) {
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
  const emit = (id: string, span: Span, spot: { page: number; x: number; y: number }) => {
    const placed = { id, ...spot, ...span }
    occupy(occupied, placed)
    result.set(id, placed)
  }

  const displaced: { item: BoardItem; span: Span; saved: Placement }[] = []
  for (const item of items) {
    if (!item.saved) continue
    const span = clampSpan(item.span, grid)
    const x = a.x + item.saved.dx
    const y = a.y + item.saved.dy
    const inside = x >= 0 && y >= 0 && x + span.w <= grid.cols && y + span.h <= grid.rows
    if (inside && isFree(occupied, item.saved.page, x, y, span)) emit(item.id, span, { page: item.saved.page, x, y })
    else displaced.push({ item, span, saved: item.saved })
  }

  displaced.sort((p, q) => p.saved.page - q.saved.page || p.saved.dy - q.saved.dy || p.saved.dx - q.saved.dx)
  for (const { item, span, saved } of displaced) {
    const target = {
      x: Math.min(Math.max(a.x + saved.dx, 0), grid.cols - span.w),
      y: Math.min(Math.max(a.y + saved.dy, 0), grid.rows - span.h),
    }
    emit(item.id, span, nearestFree(occupied, span, saved.page, target, grid))
  }

  for (const item of items) {
    if (item.saved) continue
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

export function placeNew(
  others: Placed[],
  span: Span,
  page: number,
  grid: PageGrid,
  near: Cell = anchor(grid),
): { page: number; x: number; y: number } {
  return nearestFree(occupancyOf(others), clampSpan(span, grid), page, near, grid)
}

export function tidyPage(placed: Placed[], page: number, grid: PageGrid): Map<string, Cell> {
  const a = anchor(grid)
  const onPage = placed
    .filter((p) => p.page === page)
    .sort((p, q) => p.y - q.y || p.x - q.x)
    .map((p) => ({ ...p, ...clampSpan(p, grid) }))
  const totalWidth = onPage.reduce((sum, p) => sum + p.w, 0)
  const occupied: Occupancy = new Set()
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
