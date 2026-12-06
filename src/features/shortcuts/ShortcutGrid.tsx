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
import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLiquidGlass } from '../../lib/liquidGlass'
import { useScrollFade } from '../../lib/useScrollFade'
import { spring } from '../../design/motion'
import { useSettings } from '../../state/settings'
import { useShortcuts, type Shortcut } from '../../state/shortcuts'
import { useUI } from '../../state/ui'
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
 * Instead of dnd-kit's sorting transforms, the order itself changes while dragging
 * and Motion animates every tile to its new cell.
 */
const noSortingTransforms = () => null

// The pointer picks the target; keyboard drags have no pointer, so the nearest tile does.
const collision: CollisionDetection = (args) => (args.pointerCoordinates ? pointerWithin(args) : closestCenter(args))

const measuring = { droppable: { strategy: MeasuringStrategy.Always } }

export function ShortcutGrid() {
  const shortcuts = useShortcuts((s) => s.shortcuts)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [dragOrder, setDragOrder] = useState<string[] | null>(null)
  // The tile last swapped with: a tile that moved under a resting pointer must not swap back.
  const lastSwap = useRef<string | null>(null)
  const scrollRef = useScrollFade()
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    }),
  )

  const ids = shortcuts.map((s) => s.id)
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
      useShortcuts.getState().arrange(dragOrder)
    }
    setActiveId(null)
    setDragOrder(null)
    lastSwap.current = null
  }

  const active = activeId ? byId.get(activeId) : undefined

  return (
    <div ref={scrollRef} className="grid-scroll scroll-fade" role="region" aria-label="Shortcuts">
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
            {active ? (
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
