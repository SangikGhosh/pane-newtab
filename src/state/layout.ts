import { create } from 'zustand'
import type { Placement } from '../features/board/layout'

/** Reserved ids of the board's built-in items. */
export const SEARCH_ID = 'search'
export const ADD_ID = 'add'

interface LayoutState {
  positions: Record<string, Placement>
  set: (id: string, placement: Placement) => void
  setMany: (placements: Record<string, Placement>) => void
  remove: (id: string) => void
}

export const useLayout = create<LayoutState>()((set) => ({
  positions: {},
  set: (id, placement) => set((state) => ({ positions: { ...state.positions, [id]: placement } })),
  setMany: (placements) => set((state) => ({ positions: { ...state.positions, ...placements } })),
  remove: (id) =>
    set((state) => {
      const { [id]: _removed, ...rest } = state.positions
      return { positions: rest }
    }),
}))

export function sanitizeLayout(input: unknown, knownIds: Set<string>): Record<string, Placement> {
  const result: Record<string, Placement> = {}
  if (!input || typeof input !== 'object') return result
  for (const [id, value] of Object.entries(input)) {
    if (!knownIds.has(id) || !value || typeof value !== 'object') continue
    const { page, dx, dy } = value as Record<string, unknown>
    if (!Number.isInteger(page) || !Number.isInteger(dx) || !Number.isInteger(dy) || (page as number) < 0) continue
    result[id] = { page: page as number, dx: dx as number, dy: dy as number }
  }
  return result
}
