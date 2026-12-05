import { m } from 'motion/react'
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { fade, spring } from '../design/motion'
import { useLiquidGlass } from '../lib/liquidGlass'
import { useEscape } from '../lib/useEscape'

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), select, textarea, [href], [tabindex]:not([tabindex="-1"])'

/** Modal sheet: dims the page, traps focus, restores it on close. Render inside AnimatePresence. */
export function Dialog({ onClose, labelledBy, children, className = '' }: { onClose: () => void; labelledBy: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEscape(onClose)
  useLiquidGlass(ref, { frost: 10 })

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const target = ref.current?.querySelector<HTMLElement>('[data-autofocus]') ?? ref.current?.querySelector<HTMLElement>(FOCUSABLE)
    target?.focus({ preventScroll: true })
    return () => {
      if (previous?.isConnected) previous.focus({ preventScroll: true })
    }
  }, [])

  const trapFocus = (event: KeyboardEvent) => {
    if (event.key !== 'Tab') return
    const items = Array.from(ref.current!.querySelectorAll<HTMLElement>(FOCUSABLE))
    const first = items[0]
    const last = items.at(-1)
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first?.focus()
    }
  }

  return (
    <>
      <m.div
        className="fixed inset-0 z-40 bg-black/40"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={fade}
        onPointerDown={onClose}
      />
      <div className="pointer-events-none fixed inset-0 z-40 grid place-items-center p-6">
        <m.div
          ref={ref}
          role="dialog"
          aria-modal="true"
          aria-labelledby={labelledBy}
          onKeyDown={trapFocus}
          className={`material mat-thick mat-dialog squircle shape-dialog pointer-events-auto ${className}`}
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 6, transition: { duration: 0.16 } }}
          transition={spring.panel}
        >
          {children}
        </m.div>
      </div>
    </>
  )
}
