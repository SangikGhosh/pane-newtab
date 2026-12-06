import { uid } from '../../../lib/env'
import type { WidgetConfigs } from '../defs'

type Tasks = WidgetConfigs['tasks']

export const addTask = (c: Tasks, text: string): Tasks => {
  const body = text.trim()
  return body ? { ...c, items: [...c.items, { id: uid(), text: body, done: false }] } : c
}

export const toggleTask = (c: Tasks, id: string): Tasks => ({
  ...c,
  items: c.items.map((item) => (item.id === id ? { ...item, done: !item.done } : item)),
})

export const removeTask = (c: Tasks, id: string): Tasks => ({ ...c, items: c.items.filter((item) => item.id !== id) })

export const editTask = (c: Tasks, id: string, text: string): Tasks => {
  const body = text.trim()
  return body ? { ...c, items: c.items.map((item) => (item.id === id ? { ...item, text: body } : item)) } : removeTask(c, id)
}

export const moveTask = (c: Tasks, from: number, to: number): Tasks => {
  const last = c.items.length - 1
  if (from === to || from < 0 || to < 0 || from > last || to > last) return c
  const items = [...c.items]
  items.splice(to, 0, items.splice(from, 1)[0]!)
  return { ...c, items }
}

export const clearDone = (c: Tasks): Tasks => ({ ...c, items: c.items.filter((item) => !item.done) })
