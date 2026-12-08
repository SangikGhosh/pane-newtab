import { beforeEach, describe, expect, it } from 'vitest'
import { useBoardUI } from '../../state/board'
import { useLayout } from '../../state/layout'
import { useUI } from '../../state/ui'
import { useWidgets } from '../../state/widgets'
import type { Placed } from '../board/layout'
import { addWidget, duplicateWidget, removeWidget, resizeWidget } from './actions'

const grid = { cols: 10, rows: 6 }
const placedAt = (id: string, page: number, x: number, y: number, w = 1, h = 1): Placed => ({ id, page, x, y, w, h })

beforeEach(() => {
  useWidgets.setState({ widgets: [] })
  useLayout.setState({ positions: {} })
  useUI.setState({ toast: null })
  useBoardUI.setState({ page: 0, grid, placed: [] })
})

describe('widget actions', () => {
  it('addWidget places at the anchor of the current page', () => {
    useBoardUI.setState({ page: 1 })
    const widget = addWidget('tasks')
    expect(useWidgets.getState().widgets).toEqual([widget])
    expect(useLayout.getState().positions[widget.id]).toEqual({ page: 1, dx: 0, dy: 0 })
  })

  it('addWidget honours at', () => {
    const widget = addWidget('tasks', { page: 0, x: 1, y: 1 })
    expect(useLayout.getState().positions[widget.id]).toEqual({ page: 0, dx: -4, dy: -2 })
  })

  it('addWidget on a full page goes to the next page', () => {
    useBoardUI.setState({ placed: [placedAt('wall', 0, 0, 0, 10, 6)] })
    const widget = addWidget('tasks')
    expect(useLayout.getState().positions[widget.id]?.page).toBe(1)
    expect(useBoardUI.getState().page).toBe(1)
  })

  it('resizeWidget keeps the top-left when free', () => {
    const widget = addWidget('tasks', { page: 0, x: 2, y: 1 })
    useBoardUI.setState({ placed: [placedAt(widget.id, 0, 2, 1, 2, 2)] })
    resizeWidget(widget.id, 'medium')
    expect(useWidgets.getState().widgets[0]?.size).toBe('medium')
    expect(useLayout.getState().positions[widget.id]).toEqual({ page: 0, dx: -3, dy: -2 })
  })

  it('resizeWidget moves to the nearest free spot when blocked', () => {
    const widget = addWidget('tasks', { page: 0, x: 2, y: 1 })
    useBoardUI.setState({ placed: [placedAt(widget.id, 0, 2, 1, 2, 2), placedAt('other', 0, 4, 1)] })
    resizeWidget(widget.id, 'medium')
    expect(useLayout.getState().positions[widget.id]).toEqual({ page: 0, dx: -3, dy: -1 })
  })

  it('resizeWidget ignores a size the widget does not come in', () => {
    const widget = addWidget('battery')
    resizeWidget(widget.id, 'large')
    expect(useWidgets.getState().widgets[0]?.size).toBe('small')
  })

  it('duplicateWidget copies the size and config beside the original', () => {
    const note = addWidget('note', { page: 0, x: 2, y: 1 }, { text: 'Buy milk', bg: '#25262b' })
    resizeWidget(note.id, 'small')
    useBoardUI.setState({ placed: [placedAt(note.id, 0, 2, 1, 2, 2)] })
    const copy = duplicateWidget(note.id)!
    const original = useWidgets.getState().widgets[0]!
    expect(copy.id).not.toBe(note.id)
    expect(copy).toMatchObject({ type: 'note', size: 'small', config: original.config })
    const at = useLayout.getState().positions[copy.id]!
    expect(at.page).toBe(0)
    expect(at).not.toEqual(useLayout.getState().positions[note.id])
  })

  it('removeWidget then undo restores the same position', () => {
    const widget = addWidget('tasks', { page: 0, x: 2, y: 1 })
    const saved = useLayout.getState().positions[widget.id]
    removeWidget(widget.id)
    expect(useWidgets.getState().widgets).toEqual([])
    useUI.getState().toast?.action?.run()
    expect(useWidgets.getState().widgets).toEqual([widget])
    expect(useLayout.getState().positions[widget.id]).toEqual(saved)
  })
})
