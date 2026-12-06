import { useWidgets } from '../../../state/widgets'
import type { WidgetProps } from '../registry'
import { reset } from './focus'

export function FocusOptions({ widget }: WidgetProps<'focus'>) {
  const config = widget.config

  const setLength = (key: 'focusMin' | 'breakMin', value: string) => {
    const minutes = Math.round(Number(value))
    if (!value || !Number.isFinite(minutes)) return
    const next = { ...config, [key]: Math.min(120, Math.max(1, minutes)) }
    const current = (key === 'focusMin') === (config.phase === 'focus')
    useWidgets.getState().update(widget.id, { config: config.endsAt === null && current ? reset(next) : next })
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-3">
        <label className="flex flex-1 flex-col gap-1 text-[12px] text-secondary">
          Focus (minutes)
          <input className="field" type="number" min={1} max={120} defaultValue={config.focusMin} onChange={(e) => setLength('focusMin', e.target.value)} />
        </label>
        <label className="flex flex-1 flex-col gap-1 text-[12px] text-secondary">
          Break (minutes)
          <input className="field" type="number" min={1} max={120} defaultValue={config.breakMin} onChange={(e) => setLength('breakMin', e.target.value)} />
        </label>
      </div>
      <p className="text-[11px] leading-snug text-secondary">
        The chime, notice and tab title only happen while a Pane tab is open. There are no background alerts once every Pane tab is closed.
      </p>
    </div>
  )
}
