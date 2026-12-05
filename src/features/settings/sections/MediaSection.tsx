import type { KeyboardEvent } from 'react'
import { MEDIA_POSITIONS, type MediaPosition } from '../../../state/settings'
import { Group, Row, Segmented, ToggleRow } from '../../../ui/controls'
import { removeAccess, requestAccess, useMedia } from '../../media/media'
import { useSection } from '../useSection'

const LABELS: Record<MediaPosition, string> = {
  'top-left': 'Top Left',
  'top-center': 'Top Center',
  'top-right': 'Top Right',
  'bottom-left': 'Bottom Left',
  'bottom-center': 'Bottom Center',
  'bottom-right': 'Bottom Right',
}

export function MediaSection() {
  const [media, set] = useSection('media')
  const access = useMedia((s) => s.access)

  const footer =
    access === null
      ? 'Available when Pane runs as a Chrome extension.'
      : access
        ? 'Shows audio and video playing in your other tabs, and stays for a minute after you pause. Nothing leaves this device.'
        : 'Pane needs access to your tabs to see what’s playing. Chrome describes this as reading data on all websites; Pane only reads what’s playing, and nothing leaves this device.'

  return (
    <>
      <Group footer={footer}>
        <ToggleRow
          label="Show Now Playing"
          checked={media.visible}
          onChange={(visible) => {
            set({ visible })
            if (visible && access === false) void requestAccess()
          }}
        />
        {access === false && (
          <Row label="Access to tabs">
            <button type="button" className="btn btn-primary" onClick={() => void requestAccess()}>
              Allow…
            </button>
          </Row>
        )}
      </Group>

      <Group title="Position" card={false} footer="You can also drag the player to any of these places.">
        <PositionPicker value={media.position} onChange={(position) => set({ position })} />
      </Group>

      <Group title="Style" card={false}>
        <Segmented
          label="Player style"
          value={media.style}
          onChange={(style) => set({ style })}
          options={[
            { value: 'full', label: 'Full' },
            { value: 'compact', label: 'Compact' },
          ]}
        />
      </Group>

      {access && (
        <button type="button" className="btn self-start" onClick={() => void removeAccess()}>
          Remove Access to Tabs
        </button>
      )}
    </>
  )
}

/** A small screen with the six places; arrow keys move between them. */
function PositionPicker({ value, onChange }: { value: MediaPosition; onChange: (position: MediaPosition) => void }) {
  const onKeyDown = (event: KeyboardEvent) => {
    const index = MEDIA_POSITIONS.indexOf(value)
    const row = Math.floor(index / 3)
    const column = index % 3
    const moves: Record<string, number> = {
      ArrowLeft: row * 3 + Math.max(0, column - 1),
      ArrowRight: row * 3 + Math.min(2, column + 1),
      ArrowUp: column,
      ArrowDown: 3 + column,
    }
    const next = moves[event.key]
    if (next === undefined) return
    event.preventDefault()
    onChange(MEDIA_POSITIONS[next]!)
    ;(event.currentTarget.children[next] as HTMLElement | undefined)?.focus()
  }
  return (
    <div className="np-picker" role="radiogroup" aria-label="Player position" onKeyDown={onKeyDown}>
      {MEDIA_POSITIONS.map((position) => (
        <button
          key={position}
          type="button"
          role="radio"
          aria-checked={position === value}
          aria-label={LABELS[position]}
          tabIndex={position === value ? 0 : -1}
          data-position={position}
          onClick={() => onChange(position)}
        />
      ))}
    </div>
  )
}
