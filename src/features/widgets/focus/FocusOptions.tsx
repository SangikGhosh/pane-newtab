import { useState } from 'react'
import { useWidgets } from '../../../state/widgets'
import type { WidgetProps } from '../registry'
import { setLength } from './focus'

type Key = 'focusMin' | 'breakMin'

/** Typing edits a draft; the length is committed, clamped, on blur or Enter, and an invalid draft reverts. */
function LengthField({ widget, name, label }: WidgetProps<'focus'> & { name: Key; label: string }) {
  const [draft, setDraft] = useState<string | null>(null)

  const commit = () => {
    const next = draft === null ? null : setLength(widget.config, name, draft)
    if (next) useWidgets.getState().update(widget.id, { config: next })
    setDraft(null)
  }

  return (
    <label className="flex flex-1 flex-col gap-1 text-[12px] text-secondary">
      {label}
      <input
        className="field"
        type="number"
        min={1}
        max={120}
        value={draft ?? widget.config[name]}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && commit()}
      />
    </label>
  )
}

export function FocusOptions(props: WidgetProps<'focus'>) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-3">
        <LengthField {...props} name="focusMin" label="Focus (minutes)" />
        <LengthField {...props} name="breakMin" label="Break (minutes)" />
      </div>
      <p className="text-[11px] leading-snug text-secondary">
        The chime, notice and tab title only happen while a Pane tab is open. There are no background alerts once every Pane tab is closed.
      </p>
    </div>
  )
}
