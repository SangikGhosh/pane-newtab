import { useLayoutEffect, useRef } from 'react'

/**
 * Fades a scroll container's edges only where more content is hidden (pair with .scroll-fade).
 * Watches the container and its first child, so that child must stay mounted.
 */
export function useScrollFade<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    const update = () => {
      // scrollHeight also counts children mid-animation (transformed out of place), which would
      // leave the mask on once they settle without a resize; the child's laid-out height does not.
      const child = el.firstElementChild as HTMLElement | null
      const { paddingTop, paddingBottom } = getComputedStyle(el)
      const height = child ? Math.min(el.scrollHeight, child.offsetHeight + parseFloat(paddingTop) + parseFloat(paddingBottom)) : el.scrollHeight
      const top = el.scrollTop > 2
      const bottom = el.scrollTop + el.clientHeight < height - 2
      el.style.setProperty('--fade-top', top ? '28px' : '0px')
      el.style.setProperty('--fade-bottom', bottom ? '28px' : '0px')
      // A mask hides the wallpaper from liquid glass inside, so there is none unless something fades.
      el.toggleAttribute('data-fade', top || bottom)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    if (el.firstElementChild) observer.observe(el.firstElementChild)
    el.addEventListener('scroll', update, { passive: true })
    return () => {
      observer.disconnect()
      el.removeEventListener('scroll', update)
    }
  }, [])
  return ref
}
