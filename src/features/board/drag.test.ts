import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../../state/settings'
import {
  BoardKeyboardSensor,
  BoardPointerSensor,
  cellKeyboardCoordinates,
  cellUnder,
  edgeSide,
  EDGE_ZONE_PX,
  gridOrigin,
  isEditableTarget,
  keyboardCell,
} from './drag'
import { boardMetrics, BOARD_MARGIN } from './geometry'

/** A minimal element: `closest` matches `[attr]` selectors against itself and its ancestors. */
interface Fake {
  tagName: string
  attrs: string[]
  parent: Fake | null
  isContentEditable: boolean
  closest(selector: string): Fake | null
}

function fake(tagName: string, { attrs = [] as string[], parent = null as Fake | null, isContentEditable = false } = {}): Fake {
  return {
    tagName: tagName.toUpperCase(),
    attrs,
    parent,
    isContentEditable,
    closest(selector) {
      const attr = selector.match(/^\[([\w-]+)\]$/)?.[1]
      for (let el: Fake | null = this; el; el = el.parent) if (attr && el.attrs.includes(attr)) return el
      return null
    },
  }
}

const target = (el: Fake) => el as unknown as EventTarget

describe('drag activators ignore editable targets', () => {
  it('treats text fields, editable content and [data-no-drag] areas as editable', () => {
    expect(isEditableTarget(target(fake('input')))).toBe(true)
    expect(isEditableTarget(target(fake('textarea')))).toBe(true)
    expect(isEditableTarget(target(fake('select')))).toBe(true)
    expect(isEditableTarget(target(fake('span', { parent: fake('ul', { attrs: ['data-no-drag'] }) })))).toBe(true)
    expect(isEditableTarget(target(fake('div', { isContentEditable: true })))).toBe(true)
  })

  it('lets links, buttons and plain elements drag', () => {
    expect(isEditableTarget(target(fake('a')))).toBe(false)
    expect(isEditableTarget(target(fake('div')))).toBe(false)
    expect(isEditableTarget(target(fake('button')))).toBe(false)
    expect(isEditableTarget(null)).toBe(false)
  })

  it('does not start a pointer drag from a text field', () => {
    const [activator] = BoardPointerSensor.activators
    const down = (el: Fake) => ({ nativeEvent: { isPrimary: true, button: 0 }, target: target(el) }) as never
    expect(activator!.handler(down(fake('input')), {})).toBe(false)
    expect(activator!.handler(down(fake('a')), {})).toBe(true)
  })

  it('starts a keyboard drag with Space only, and never from a text field', () => {
    const [activator] = BoardKeyboardSensor.activators
    const context = { active: { activatorNode: { current: null } } } as never
    const key = (code: string, el: Fake) => ({ nativeEvent: { code }, target: target(el), preventDefault() {} }) as never
    expect(activator!.handler(key('Space', fake('input')), {}, context)).toBe(false)
    expect(activator!.handler(key('Enter', fake('a')), {}, context)).toBe(false)
    expect(activator!.handler(key('Space', fake('a')), {}, context)).toBe(true)
  })
})

const metrics = boardMetrics(DEFAULT_SETTINGS.grid)

describe('cellKeyboardCoordinates', () => {
  const step = (code: string) =>
    cellKeyboardCoordinates(metrics)({ code } as KeyboardEvent, { currentCoordinates: { x: 100, y: 50 } } as never)

  it('moves one pitch per arrow', () => {
    expect(step('ArrowRight')).toEqual({ x: 100 + metrics.pitchX, y: 50 })
    expect(step('ArrowLeft')).toEqual({ x: 100 - metrics.pitchX, y: 50 })
    expect(step('ArrowDown')).toEqual({ x: 100, y: 50 + metrics.pitchY })
    expect(step('ArrowUp')).toEqual({ x: 100, y: 50 - metrics.pitchY })
    expect(step('KeyA')).toBeUndefined()
  })
})

describe('keyboardCell', () => {
  const grid = { cols: 6, rows: 4 }
  const span = { w: 2, h: 1 }

  it('stays on the page vertically', () => {
    expect(keyboardCell({ x: 2, y: 0 }, { x: 0, y: -1 }, span, 0, 1, grid)).toEqual({ page: 0, x: 2, y: 0 })
    expect(keyboardCell({ x: 2, y: 3 }, { x: 0, y: 1 }, span, 0, 1, grid)).toEqual({ page: 0, x: 2, y: 3 })
  })

  it('flips the page across a side edge, entering at the near side', () => {
    expect(keyboardCell({ x: 4, y: 1 }, { x: 1, y: 0 }, span, 0, 1, grid)).toEqual({ page: 1, x: 0, y: 1 })
    expect(keyboardCell({ x: 0, y: 1 }, { x: -1, y: 0 }, span, 1, 1, grid)).toEqual({ page: 0, x: 4, y: 1 })
  })

  it('stops at the first and last page', () => {
    expect(keyboardCell({ x: 0, y: 1 }, { x: -1, y: 0 }, span, 0, 1, grid)).toEqual({ page: 0, x: 0, y: 1 })
    expect(keyboardCell({ x: 4, y: 1 }, { x: 1, y: 0 }, span, 1, 1, grid)).toEqual({ page: 1, x: 4, y: 1 })
  })
})

describe('edgeSide', () => {
  const board = { left: 0, right: 1000 }

  it('is the side whose edge zone holds the pointer', () => {
    expect(edgeSide(EDGE_ZONE_PX - 1, board)).toBe(-1)
    expect(edgeSide(1000 - EDGE_ZONE_PX + 1, board)).toBe(1)
    expect(edgeSide(500, board)).toBe(0)
  })
})

describe('gridOrigin', () => {
  it('is the top-left of the centred page grid', () => {
    const board = { left: 10, top: 20, width: 1000, height: 700 }
    const grid = { cols: 4, rows: 3 }
    const gridW = 4 * metrics.cellW + 3 * metrics.gapX
    const gridH = 3 * metrics.cellH + 2 * metrics.gapY
    expect(gridOrigin(board, grid, metrics)).toEqual({
      x: 10 + BOARD_MARGIN.side + (1000 - BOARD_MARGIN.side * 2 - gridW) / 2,
      y: 20 + BOARD_MARGIN.top + (700 - BOARD_MARGIN.top - BOARD_MARGIN.bottom - gridH) / 2,
    })
  })
})

describe('cellUnder', () => {
  const board = { left: 0, top: 0, width: 1000, height: 700 }
  const grid = { cols: 4, rows: 3 }
  const origin = gridOrigin(board, grid, metrics)

  it('is the cell containing the point', () => {
    const point = { x: origin.x + metrics.pitchX * 2 + 3, y: origin.y + metrics.pitchY + metrics.cellH - 1 }
    expect(cellUnder(point, board, grid, metrics)).toEqual({ x: 2, y: 1 })
  })

  it('clamps a point in the margin to the nearest cell', () => {
    expect(cellUnder({ x: -50, y: 9999 }, board, grid, metrics)).toEqual({ x: 0, y: 2 })
  })
})
