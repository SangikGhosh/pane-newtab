import { AnimatePresence, m } from 'motion/react'
import { Check } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { spring } from '../design/motion'
import { useLiquidGlass } from '../lib/liquidGlass'
import { useEscape } from '../lib/useEscape'
import { useUI, type MenuState } from '../state/ui'

export function ContextMenu() {
  const menu = useUI((s) => s.menu)
  return <AnimatePresence>{menu && <MenuSurface key={`${menu.x}:${menu.y}`} menu={menu} />}</AnimatePresence>
}

function MenuSurface({ menu }: { menu: MenuState }) {
  const close = useUI((s) => s.closeMenu)
  const ref = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState({ left: menu.x, top: menu.y, origin: 'top left', ready: false })

  useEscape(close)
  useLiquidGlass(ref)

  // Keep the menu on screen, flipping toward the pointer so it still grows from it.
  useLayoutEffect(() => {
    const el = ref.current!
    const { width, height } = el.getBoundingClientRect()
    const flipX = menu.x + width > innerWidth - 8
    const flipY = menu.y + height > innerHeight - 8
    setPlace({
      left: Math.max(8, flipX ? menu.x - width : menu.x),
      top: Math.max(8, flipY ? menu.y - height : menu.y),
      origin: `${flipY ? 'bottom' : 'top'} ${flipX ? 'right' : 'left'}`,
      ready: true,
    })
    const previous = document.activeElement as HTMLElement | null
    el.querySelector<HTMLElement>('[role^="menuitem"]')?.focus({ preventScroll: true })
    return () => {
      if (previous?.isConnected && (document.activeElement === document.body || el.contains(document.activeElement))) previous.focus({ preventScroll: true })
    }
  }, [menu])

  useEffect(() => {
    const onPointer = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && close()
    addEventListener('pointerdown', onPointer, true)
    addEventListener('resize', close)
    addEventListener('blur', close)
    addEventListener('wheel', close, { passive: true })
    return () => {
      removeEventListener('pointerdown', onPointer, true)
      removeEventListener('resize', close)
      removeEventListener('blur', close)
      removeEventListener('wheel', close)
    }
  }, [close])

  const onKeyDown = (event: KeyboardEvent) => {
    const items = Array.from(ref.current!.querySelectorAll<HTMLElement>('[role^="menuitem"]'))
    const index = items.indexOf(document.activeElement as HTMLElement)
    const go = (i: number) => items[(i + items.length) % items.length]?.focus()
    if (event.key === 'ArrowDown') go(index + 1)
    else if (event.key === 'ArrowUp') go(index - 1)
    else if (event.key === 'Home') go(0)
    else if (event.key === 'End') go(-1)
    else if (event.key === 'Tab') close()
    else return
    event.preventDefault()
  }

  return (
    <m.div
      ref={ref}
      role="menu"
      onKeyDown={onKeyDown}
      onContextMenu={(e) => e.preventDefault()}
      className="material mat-float squircle shape-menu fixed z-50 min-w-52"
      style={{ left: place.left, top: place.top, transformOrigin: place.origin, visibility: place.ready ? 'visible' : 'hidden' }}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.12 } }}
      transition={spring.snappy}
    >
      {menu.entries.map((entry, i) =>
        entry === 'separator' ? (
          <div key={i} role="separator" className="mx-2 my-[5px] h-px bg-[rgb(var(--ink)/0.1)]" />
        ) : (
          <button
            key={entry.label}
            type="button"
            role={entry.checked === undefined ? 'menuitem' : 'menuitemradio'}
            aria-checked={entry.checked}
            className={`menu-item ${entry.danger ? 'menu-item-danger' : ''}`}
            onClick={() => {
              close()
              entry.onSelect()
            }}
          >
            {entry.checked !== undefined ? <Check size={15} strokeWidth={2.2} aria-hidden className={entry.checked ? '' : 'invisible'} /> : entry.icon && <entry.icon size={15} strokeWidth={1.9} aria-hidden />}
            {entry.label}
          </button>
        ),
      )}
    </m.div>
  )
}
