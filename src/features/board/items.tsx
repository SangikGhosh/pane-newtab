import { Plus } from 'lucide-react'
import { useRef } from 'react'
import { useLiquidGlass } from '../../lib/liquidGlass'
import { useSettings } from '../../state/settings'
import type { Shortcut } from '../../state/shortcuts'
import { useUI } from '../../state/ui'
import { SearchBar } from '../search/SearchBar'
import { menuPoint, shortcutMenu } from '../shortcuts/actions'
import { ShortcutIconView } from '../shortcuts/ShortcutIconView'

export function TileBody({ shortcut }: { shortcut: Shortcut }) {
  return (
    <span className="tile-link">
      <ShortcutIconView shortcut={shortcut} />
      <span className="tile-label">{shortcut.title}</span>
    </span>
  )
}

export function ShortcutItem({ shortcut }: { shortcut: Shortcut }) {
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

export function AddItem() {
  const ref = useRef<HTMLSpanElement>(null)
  // Matches the icons' plate; with no plates, the tile still needs one, so it is glass.
  const frosted = useSettings((s) => s.settings.grid.plate === 'frosted')
  useLiquidGlass(ref, { active: !frosted, press: true })
  return (
    <div className="tile add-tile">
      <button type="button" className="tile-link" onClick={() => useUI.getState().openEditor({ mode: 'add' })}>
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
