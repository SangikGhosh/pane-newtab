import type { CSSProperties } from 'react'
import { useWidgets } from '../../../state/widgets'
import type { WidgetProps } from '../registry'
import { focusNote } from './note'

const SAMPLE = 'Water the plants before lunch.'

/**
 * A solid-coloured note whose text is edited in place. Until it is clicked, its field lets the
 * pointer through, so the note is dragged like any widget; clicking it, or Edit Note, starts editing
 * and clicking anywhere else stops. Every keystroke is saved.
 */
export function NoteWidget({ widget, size, preview }: WidgetProps<'note'>) {
  const { title, text, bg, ink, scale, weight, align } = widget.config
  const style = { '--note-bg': bg, '--note-ink': ink, '--note-scale': scale / 100, fontWeight: weight, textAlign: align } as CSSProperties

  return (
    <div
      className="note squircle shape-panel"
      data-size={size}
      style={style}
      onClick={() => !preview && focusNote(widget.id)}
      // Pressing the note's title or padding while editing keeps the caret where it is.
      onMouseDown={(e) => {
        if (e.target !== document.activeElement && (e.currentTarget as HTMLElement).contains(document.activeElement)) e.preventDefault()
      }}
    >
      {title && <div className="note-title">{title}</div>}
      <textarea
        className="note-text"
        aria-label={title || 'Note'}
        placeholder="Write something…"
        value={preview && !text ? SAMPLE : text}
        readOnly={preview}
        tabIndex={preview ? -1 : undefined}
        maxLength={2000}
        onChange={(e) => useWidgets.getState().update(widget.id, { config: { text: e.target.value } })}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return
          e.preventDefault()
          e.currentTarget.blur()
        }}
      />
    </div>
  )
}
