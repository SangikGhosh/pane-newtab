import { create } from 'zustand'
import type { Metrics } from '../features/board/geometry'
import { placeNew, toPlacement, type PageGrid, type Placed, type Span } from '../features/board/layout'
import { useLayout } from './layout'

export interface BoardCell {
  page: number
  x: number
  y: number
}

interface BoardUIState {
  page: number
  setPage: (page: number) => void
  /** What the board shows, published by it for the actions that place items outside React. */
  grid: PageGrid
  placed: Placed[]
  view: { element: HTMLElement; metrics: Metrics } | null
  publish: (board: Pick<BoardUIState, 'grid' | 'placed' | 'view'>) => void
}

export const useBoardUI = create<BoardUIState>()((set) => ({
  page: 0,
  setPage: (page) => set({ page }),
  grid: { cols: 10, rows: 6 },
  placed: [],
  view: null,
  publish: (board) => set(board),
}))

/** Saves a position for a new item: the nearest free spot to `at`, else to the current page's centre. Shows its page. */
export function placeOnBoard(id: string, span: Span, at?: BoardCell): void {
  const { page, grid, placed, setPage } = useBoardUI.getState()
  const spot = placeNew(placed, span, at?.page ?? page, grid, at)
  useLayout.getState().set(id, toPlacement(spot.page, spot.x, spot.y, grid))
  if (spot.page !== page) setPage(spot.page)
}
