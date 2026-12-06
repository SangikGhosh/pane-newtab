import { create } from 'zustand'

interface BoardUIState {
  page: number
  setPage: (page: number) => void
}

export const useBoardUI = create<BoardUIState>()((set) => ({
  page: 0,
  setPage: (page) => set({ page }),
}))
