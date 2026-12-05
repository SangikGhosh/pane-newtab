import {
  closestCenter,
  defaultDropAnimationSideEffects,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  pointerWithin,
  PointerSensor,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragOverEvent,
  type DropAnimation,
} from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { AnimatePresence, m } from 'motion/react'
import { Plus } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { useLiquidGlass } from '../../lib/liquidGlass'
import { useScrollFade } from '../../lib/useScrollFade'
import { spring } from '../../design/motion'
import { useSettings, type Settings } from '../../state/settings'
import { useShortcuts, type Shortcut } from '../../state/shortcuts'
import { useUI } from '../../state/ui'
import { CLOCK_ID, ClockCell, ClockResizeHandle, clockMenu } from '../clock/ClockWidget'
import { faceSpan } from '../clock/faces'
import { menuPoint, shortcutMenu } from './actions'
import { ShortcutIconView } from './ShortcutIconView'

const dropAnimation: DropAnimation = {
  duration: 300,
  easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
  sideEffects: defaultDropAnimationSideEffects({ className: { dragOverlay: 'dropping' }, styles: { active: { opacity: '0.32' } } }),
}

const presence = {
  initial: { opacity: 0, scale: 0.8 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.8, transition: { duration: 0.18 } },
}

/*
 * Tiles differ in size once the clock is in the grid, so instead of dnd-kit's sorting
 * transforms, the order itself changes while dragging and Motion animates every tile
 * to its new cell.
 */
const noSortingTransforms = () => null

// The pointer picks the target; keyboard drags have no pointer, so the nearest tile does.
const collision: CollisionDetection = (args) => (args.pointerCoordinates ? pointerWithin(args) : closestCenter(args))

const measuring = { droppable: { strategy: MeasuringStrategy.Always } }

export function ShortcutGrid() {
  const shortcuts = useShortcuts((s) => s.shortcuts)
  const clock = useSettings((s) => s.settings.clock)
  const { columns, rows } = useSettings((s) => s.settings.grid)
  // A clock as tall as the grid would leave every shortcut below the fold: keep a row of them in view.
  const visibleRows = clock.visible ? Math.max(rows, faceSpan(clock.style, clock.size, columns)[1] + 1) : rows
  const [activeId, setActiveId] = useState<string | null>(null)
  const [dragOrder, setDragOrder] = useState<string[] | null>(null)
  // The tile last swapped with: a tile that moved under a resting pointer must not swap back.
  const lastSwap = useRef<string | null>(null)
  const scrollRef = useScrollFade()
  // The grid snaps to its tiles, and Chrome keeps the tile it was snapped to in place when the
  // layout changes: a clock changing size would scroll itself away. Snapping pauses meanwhile.
  useEffect(() => {
    const span = ({ clock, grid }: Settings) => (clock.visible ? faceSpan(clock.style, clock.size, grid.columns).join() : '')
    let timer = 0
    const unsubscribe = useSettings.subscribe((state, prev) => {
      const el = scrollRef.current
      if (!el || span(state.settings) === span(prev.settings)) return
      el.style.scrollSnapType = 'none'
      clearTimeout(timer)
      timer = window.setTimeout(() => el.style.removeProperty('scroll-snap-type'), 600)
    })
    return () => {
      unsubscribe()
      clearTimeout(timer)
    }
  }, [scrollRef])
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    }),
  )

  const ids = shortcuts.map((s) => s.id)
  if (clock.visible) ids.splice(Math.min(clock.index, ids.length), 0, CLOCK_ID)
  const order = dragOrder ?? ids
  const byId = new Map(shortcuts.map((s) => [s.id, s]))

  const onDragOver = ({ active, over }: DragOverEvent) => {
    const target = over ? String(over.id) : null
    if (!target) {
      lastSwap.current = null
      return
    }
    if (target === active.id || target === lastSwap.current) return
    lastSwap.current = target
    setDragOrder((current) => current && arrayMove(current, current.indexOf(String(active.id)), current.indexOf(target)))
  }

  const finish = (commit: boolean) => {
    if (commit && dragOrder) {
      useShortcuts.getState().arrange(dragOrder.filter((id) => id !== CLOCK_ID))
      if (dragOrder.includes(CLOCK_ID)) useSettings.getState().update('clock', { index: dragOrder.indexOf(CLOCK_ID) })
    }
    setActiveId(null)
    setDragOrder(null)
    lastSwap.current = null
  }

  const active = activeId ? byId.get(activeId) : undefined

  return (
    <div ref={scrollRef} className="grid-scroll scroll-fade" role="region" aria-label="Shortcuts" style={visibleRows !== rows ? ({ '--rows': visibleRows } as CSSProperties) : undefined}>
      <DndContext
        sensors={sensors}
        collisionDetection={collision}
        measuring={measuring}
        onDragStart={({ active }) => {
          setActiveId(String(active.id))
          setDragOrder(ids)
        }}
        onDragOver={onDragOver}
        onDragEnd={() => finish(true)}
        onDragCancel={() => finish(false)}
        accessibility={{
          screenReaderInstructions: {
            draggable: 'To reorder, press Space to pick up the shortcut, use the arrow keys to move it, then press Space again to drop it.',
          },
        }}
      >
        <SortableContext items={order} strategy={noSortingTransforms}>
          <ul className="grid">
            <AnimatePresence initial={false} mode="popLayout">
              {order.map((id) => {
                if (id === CLOCK_ID) return <ClockTile key={id} />
                const shortcut = byId.get(id)
                return shortcut && <SortableTile key={id} shortcut={shortcut} />
              })}
              <AddTile key="add" />
            </AnimatePresence>
          </ul>
        </SortableContext>
        {/* Portaled: the stack's translate would otherwise become the overlay's containing block. */}
        {createPortal(
          <DragOverlay dropAnimation={dropAnimation} zIndex={60}>
            {activeId === CLOCK_ID ? (
              <ClockCell overlay className="tile-overlay" />
            ) : active ? (
              <div className="tile-overlay" style={{ width: 'calc(var(--icon-size) * 1.32)' }}>
                <TileBody shortcut={active} />
              </div>
            ) : null}
          </DragOverlay>,
          document.body,
        )}
      </DndContext>
    </div>
  )
}

function TileBody({ shortcut }: { shortcut: Shortcut }) {
  return (
    <span className="tile-link">
      <ShortcutIconView shortcut={shortcut} />
      <span className="tile-label">{shortcut.title}</span>
    </span>
  )
}

function SortableTile({ shortcut }: { shortcut: Shortcut }) {
  const openIn = useSettings((s) => s.settings.general.openIn)
  const { setNodeRef, setActivatorNodeRef, listeners, attributes, isDragging } = useSortable({ id: shortcut.id })

  return (
    <m.li layout="position" transition={spring.default} {...presence} className="tile">
      <div ref={setNodeRef} className={isDragging ? 'tile-dragging' : undefined}>
        <a
          ref={setActivatorNodeRef}
          href={shortcut.url}
          target={openIn === 'new' ? '_blank' : undefined}
          rel="noreferrer"
          draggable={false}
          className="tile-link"
          aria-label={shortcut.title}
          aria-describedby={attributes['aria-describedby']}
          aria-roledescription="sortable shortcut"
          {...listeners}
          onContextMenu={(event) => {
            event.preventDefault()
            event.stopPropagation()
            useUI.getState().openMenu({ ...menuPoint(event), entries: shortcutMenu(shortcut) })
          }}
        >
          <ShortcutIconView shortcut={shortcut} />
          <span className="tile-label" aria-hidden>
            {shortcut.title}
          </span>
        </a>
      </div>
    </m.li>
  )
}

/** The clock widget, covering several cells, sorted with the shortcuts. */
function ClockTile() {
  const { style, size } = useSettings((s) => s.settings.clock)
  const columns = useSettings((s) => s.settings.grid.columns)
  const { setNodeRef, listeners, attributes, isDragging } = useSortable({ id: CLOCK_ID })
  const [c, r] = faceSpan(style, size, columns)
  return (
    // Animates size too: a resize glides from the old size (transform only, nothing redrawn).
    <m.li
      layout
      transition={spring.default}
      {...presence}
      className="tile"
      style={{ gridColumn: `span ${c}`, gridRow: `span ${r}` } as CSSProperties}
    >
      <ClockCell
        ref={setNodeRef}
        className={isDragging ? 'tile-dragging' : undefined}
        {...attributes}
        aria-roledescription="sortable widget"
        {...listeners}
        onContextMenu={(event) => {
          if (event.shiftKey) return
          event.preventDefault()
          event.stopPropagation()
          useUI.getState().openMenu({ ...menuPoint(event), entries: clockMenu() })
        }}
      >
        {!isDragging && <ClockResizeHandle />}
      </ClockCell>
    </m.li>
  )
}

function AddTile() {
  const ref = useRef<HTMLSpanElement>(null)
  // Matches the icons' plate; with no plates, the tile still needs one, so it is glass.
  const frosted = useSettings((s) => s.settings.grid.plate === 'frosted')
  useLiquidGlass(ref, { active: !frosted, press: true })
  return (
    <m.li layout="position" transition={spring.default} {...presence} className="tile add-tile">
      <button type="button" className="tile-link" onClick={() => useUI.getState().openEditor({ mode: 'add' })}>
        <span ref={ref} className={`tile-icon squircle add-icon ${frosted ? 'plate-frosted' : 'plate-adaptive material glass-clear'}`}>
          <Plus strokeWidth={1.8} style={{ width: '38%', height: '38%' }} aria-hidden />
        </span>
        <span className="tile-label">Add</span>
      </button>
    </m.li>
  )
}
