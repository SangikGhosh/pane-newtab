import { useWidgets } from '../../../state/widgets'
import type { WidgetConfigs } from '../defs'
import type { WidgetProps } from '../registry'

export function CountdownOptions({ widget }: WidgetProps<'countdown'>) {
  const { title, date, time } = widget.config
  const set = (patch: Partial<WidgetConfigs['countdown']>) => useWidgets.getState().update(widget.id, { config: patch })

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-[12px] text-secondary">
        Title
        <input className="field" type="text" maxLength={80} value={title} onChange={(e) => set({ title: e.target.value })} />
      </label>
      <label className="flex flex-col gap-1 text-[12px] text-secondary">
        Date
        <input className="field" type="date" required value={date} onChange={(e) => e.target.value && set({ date: e.target.value })} />
      </label>
      <label className="flex flex-col gap-1 text-[12px] text-secondary">
        Time (optional)
        <input className="field" type="time" value={time} onChange={(e) => set({ time: e.target.value })} />
      </label>
    </div>
  )
}
