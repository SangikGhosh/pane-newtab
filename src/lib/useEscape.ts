import { useEffect, useLayoutEffect, useRef } from 'react'

/* Escape closes only the top-most open layer (menu > dialog > panel). */

const stack: Array<{ current: () => void }> = []

addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || event.defaultPrevented || !stack.length) return
  event.preventDefault()
  stack.at(-1)!.current()
})

export function useEscape(handler: () => void, enabled = true): void {
  const ref = useRef(handler)
  useLayoutEffect(() => {
    ref.current = handler
  })
  useEffect(() => {
    if (!enabled) return
    stack.push(ref)
    return () => {
      stack.splice(stack.lastIndexOf(ref), 1)
    }
  }, [enabled])
}

export function hasOpenLayer(): boolean {
  return stack.length > 0
}
