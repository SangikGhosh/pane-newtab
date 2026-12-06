import { AnimatePresence, m } from 'motion/react'
import { useEffect, useRef, type WheelEvent } from 'react'
import { spring } from '../../design/motion'
import { hasOpenLayer } from '../../lib/useEscape'
import { useBoardUI } from '../../state/board'
import { useShortcuts } from '../../state/shortcuts'
import { useWidgets } from '../../state/widgets'
import { ClockCell } from '../clock/ClockWidget'
import { BOARD_MARGIN } from './geometry'
import { AddItem, SearchItem, ShortcutItem } from './items'
import { PageDots } from './PageDots'
import { clampPage, useBoard, type BoardEntry } from './useBoard'
import type { Placed } from './layout'

const WHEEL_THRESHOLD = 60
const WHEEL_COOLDOWN_MS = 450

const presence = {
  initial: { opacity: 0, scale: 0.8 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.8, transition: { duration: 0.18 } },
}

function isTyping(el: Element | null): boolean {
  return !!el && (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement || (el as HTMLElement).isContentEditable)
}

export function Board() {
  const { ref, grid, metrics, placed, pages, entries } = useBoard()
  const storedPage = useBoardUI((s) => s.page)
  const setPage = useBoardUI((s) => s.setPage)
  const shortcuts = useShortcuts((s) => s.shortcuts)
  const widgets = useWidgets((s) => s.widgets)
  const page = clampPage(storedPage, pages)
  const wheel = useRef({ delta: 0, last: 0, lockedUntil: 0 })

  useEffect(() => {
    if (page !== storedPage) setPage(page)
  }, [page, storedPage, setPage])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.key !== 'PageUp' && event.key !== 'PageDown') || event.defaultPrevented || hasOpenLayer() || isTyping(document.activeElement)) return
      event.preventDefault()
      setPage(clampPage(useBoardUI.getState().page + (event.key === 'PageDown' ? 1 : -1), pages))
    }
    addEventListener('keydown', onKeyDown)
    return () => removeEventListener('keydown', onKeyDown)
  }, [pages, setPage])

  const onWheel = (event: WheelEvent) => {
    const delta = event.shiftKey && event.deltaX === 0 ? event.deltaY : event.deltaX
    const state = wheel.current
    if (!delta || event.timeStamp < state.lockedUntil) return
    // A pause between gestures starts a fresh count.
    if (event.timeStamp - state.last > 200) state.delta = 0
    state.last = event.timeStamp
    state.delta += delta
    if (Math.abs(state.delta) < WHEEL_THRESHOLD) return
    setPage(clampPage(page + Math.sign(state.delta), pages))
    state.delta = 0
    state.lockedUntil = event.timeStamp + WHEEL_COOLDOWN_MS
  }

  const shortcutById = new Map(shortcuts.map((s) => [s.id, s]))
  const widgetById = new Map(widgets.map((w) => [w.id, w]))

  const content = (entry: BoardEntry) => {
    switch (entry.kind) {
      case 'search':
        return <SearchItem />
      case 'add':
        return <AddItem />
      case 'shortcut': {
        const shortcut = shortcutById.get(entry.id)
        return shortcut && <ShortcutItem shortcut={shortcut} />
      }
      case 'widget': {
        const widget = widgetById.get(entry.id)
        return widget?.type === 'clock' ? <ClockCell clockStyle={widget.config.style} size={widget.size} /> : null
      }
    }
  }

  const cell = (p: Placed) => {
    const entry = entries.get(p.id)
    return (
      entry && (
        <m.li
          key={p.id}
          layout="position"
          transition={spring.default}
          {...presence}
          className="board-item"
          style={{ gridColumn: `${p.x + 1} / span ${p.w}`, gridRow: `${p.y + 1} / span ${p.h}` }}
        >
          {content(entry)}
        </m.li>
      )
    )
  }

  return (
    <section ref={ref} className="board" aria-label="Board" onWheel={onWheel}>
      <m.div className="board-track" animate={{ x: `${-page * 100}%` }} transition={spring.panel} initial={false}>
        {Array.from({ length: pages }, (_, index) => (
          <ul
            key={index}
            className="board-page"
            inert={index !== page}
            style={{
              padding: `${BOARD_MARGIN.top}px ${BOARD_MARGIN.side}px ${BOARD_MARGIN.bottom}px`,
              gridTemplateColumns: `repeat(${grid.cols}, ${metrics.cellW}px)`,
              gridTemplateRows: `repeat(${grid.rows}, ${metrics.cellH}px)`,
              columnGap: metrics.gapX,
              rowGap: metrics.gapY,
            }}
          >
            <AnimatePresence initial={false}>{placed.filter((p) => p.page === index).map(cell)}</AnimatePresence>
          </ul>
        ))}
      </m.div>
      {pages > 1 && <PageDots pages={pages} page={page} onSelect={setPage} />}
    </section>
  )
}
