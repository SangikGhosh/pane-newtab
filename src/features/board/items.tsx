import { useDraggable } from '@dnd-kit/core'
import { Plus } from 'lucide-react'
import { m } from 'motion/react'
import { useRef, type CSSProperties, type ReactNode } from 'react'
import { spring } from '../../design/motion'
import { useLiquidGlass } from '../../lib/liquidGlass'
import { useSettings } from '../../state/settings'
import type { Shortcut } from '../../state/shortcuts'
import { useUI } from '../../state/ui'
import { SearchBar } from '../search/SearchBar'
import { menuPoint, shortcutMenu } from '../shortcuts/actions'
import { ShortcutIconView } from '../shortcuts/ShortcutIconView'
import type { BoardEntry } from './useBoard'

// Fades `--presence`, not opacity: an ancestor with opacity below 1 is a backdrop root, so the glass inside would have nothing to blur.
// The leaf surfaces read it in index.css.
const presence = {
  initial: { '--presence': 0, scale: 0.8 },
  animate: { '--presence': 1, scale: 1 },
  exit: { '--presence': 0, scale: 0.8, transition: { duration: 0.18 } },
}

/**
 * A board item that moves by pointer or keyboard. Shortcuts and the Add tile are picked up from
 * their link or button; other items take focus themselves. `lifted` hides the item while it is
 * dragged; `settling` is the render where a drop moves it. Neither animates its layout: the
 * overlay's landing is the only motion.
 */
export function DraggableItem({
  id,
  label,
  focusable,
  lifted,
  settling,
  style,
  children,
}: {
  id: string
  label: string
  focusable: boolean
  lifted: boolean
  settling: boolean
  style: CSSProperties
  children: (describedBy: string) => ReactNode
}) {
  const { setNodeRef, listeners, attributes } = useDraggable({ id })
  const describedBy = attributes['aria-describedby']
  return (
    <m.li
      ref={setNodeRef}
      {...listeners}
      {...(focusable && { tabIndex: 0, 'aria-label': label, 'aria-roledescription': 'movable item', 'aria-describedby': describedBy })}
      layout={lifted || settling ? false : 'position'}
      transition={spring.default}
      initial={settling ? false : presence.initial}
      animate={presence.animate}
      exit={presence.exit}
      className={`board-item${lifted ? ' is-lifted' : ''}`}
      style={style}
    >
      {children(describedBy)}
    </m.li>
  )
}

/** The faint footprint where a dragged item will land, in the item's own shape. */
export function ItemGhost({ kind }: { kind: BoardEntry['kind'] }) {
  if (kind === 'search') return <div className="search board-ghost" />
  if (kind === 'widget') return <div className="board-ghost board-ghost-fill squircle" />
  return (
    <div className="tile">
      <span className="tile-link">
        <span className="tile-icon squircle board-ghost" />
        <span className="tile-label">&nbsp;</span>
      </span>
    </div>
  )
}

export function TileBody({ shortcut }: { shortcut: Shortcut }) {
  return (
    <span className="tile-link">
      <ShortcutIconView shortcut={shortcut} />
      <span className="tile-label">{shortcut.title}</span>
    </span>
  )
}

export function ShortcutItem({ shortcut, describedBy }: { shortcut: Shortcut; describedBy?: string }) {
  const openIn = useSettings((s) => s.settings.general.openIn)
  return (
    <div className="tile">
      <a
        href={shortcut.url}
        target={openIn === 'new' ? '_blank' : undefined}
        rel="noreferrer"
        draggable={false}
        className="tile-link"
        aria-label={shortcut.title}
        aria-describedby={describedBy}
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
  )
}

export function AddItem({ describedBy }: { describedBy?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  // Matches the icons' plate; with no plates, the tile still needs one, so it is glass.
  const frosted = useSettings((s) => s.settings.grid.plate === 'frosted')
  useLiquidGlass(ref, { active: !frosted, press: true })
  return (
    <div className="tile add-tile">
      <button type="button" className="tile-link" aria-describedby={describedBy} onClick={() => useUI.getState().openEditor({ mode: 'add' })}>
        <span ref={ref} className={`tile-icon squircle add-icon ${frosted ? 'plate-frosted' : 'plate-adaptive material glass-clear'}`}>
          <Plus strokeWidth={1.8} style={{ width: '38%', height: '38%' }} aria-hidden />
        </span>
        <span className="tile-label">Add</span>
      </button>
    </div>
  )
}

export function SearchItem() {
  return <SearchBar />
}
