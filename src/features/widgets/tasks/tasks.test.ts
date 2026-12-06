import { describe, expect, it } from 'vitest'
import { addTask, clearDone, editTask, moveTask, removeTask, toggleTask } from './tasks'

const config = {
  title: 'Tasks',
  items: [
    { id: 'a', text: 'A', done: false },
    { id: 'b', text: 'B', done: true },
    { id: 'c', text: 'C', done: false },
  ],
}
const ids = (c: typeof config) => c.items.map((i) => i.id)

describe('addTask', () => {
  it('appends a trimmed, undone task', () => {
    const next = addTask(config, '  Milk ')
    expect(next.items).toHaveLength(4)
    expect(next.items[3]).toMatchObject({ text: 'Milk', done: false })
    expect(config.items).toHaveLength(3)
  })
  it('trims and ignores blank', () => {
    expect(addTask(config, '   ')).toBe(config)
  })
})

describe('toggleTask', () => {
  it('flips done for the given id only', () => {
    expect(toggleTask(config, 'a').items.map((i) => i.done)).toEqual([true, true, false])
    expect(toggleTask(config, 'b').items[1]!.done).toBe(false)
  })
})

describe('editTask', () => {
  it('replaces the trimmed text', () => {
    expect(editTask(config, 'a', ' Z ').items[0]!.text).toBe('Z')
  })
  it('with empty text removes', () => {
    expect(ids(editTask(config, 'a', '  '))).toEqual(['b', 'c'])
  })
})

describe('removeTask', () => {
  it('drops the task', () => {
    expect(ids(removeTask(config, 'b'))).toEqual(['a', 'c'])
  })
})

describe('moveTask', () => {
  it('moves an item to a new index', () => {
    expect(ids(moveTask(config, 0, 2))).toEqual(['b', 'c', 'a'])
    expect(ids(moveTask(config, 2, 0))).toEqual(['c', 'a', 'b'])
  })
  it('out of range is a no-op', () => {
    expect(moveTask(config, 0, 3)).toBe(config)
    expect(moveTask(config, -1, 1)).toBe(config)
    expect(moveTask(config, 1, 1)).toBe(config)
  })
})

describe('clearDone', () => {
  it('removes completed tasks', () => {
    expect(ids(clearDone(config))).toEqual(['a', 'c'])
  })
})
