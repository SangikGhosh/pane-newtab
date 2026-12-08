import { AlignCenter, AlignLeft, AlignRight } from 'lucide-react'
import { useId } from 'react'
import { useWidgets } from '../../../state/widgets'
import { Group, Row, SegmentedRow, SliderRow } from '../../../ui/controls'
import { ColourInput } from '../../settings/sections/BoldColours'
import type { WidgetProps } from '../registry'
import { NOTE_PRESETS, NOTE_SCALE, type NoteAlign, type NoteConfig, type NoteWeight } from './note'

const WEIGHTS: { value: `${NoteWeight}`; label: string }[] = [
  { value: '400', label: 'Regular' },
  { value: '500', label: 'Medium' },
  { value: '600', label: 'Semibold' },
  { value: '700', label: 'Bold' },
]

/** One note's look, from its Customise… item: each change shows on the note at once. */
export function NoteOptions({ widget }: WidgetProps<'note'>) {
  const titleId = useId()
  const config = widget.config
  const set = (patch: Partial<NoteConfig>) => useWidgets.getState().update(widget.id, { config: patch })
  const selected = NOTE_PRESETS.find((p) => p.bg === config.bg && p.ink === config.ink)

  return (
    <>
      <Group title="Colours" card={false} footer={selected ? undefined : 'Custom colours: choose a preset to start again from it.'}>
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Colour presets">
          {NOTE_PRESETS.map((preset) => (
            <button key={preset.name} type="button" className="clock-option" aria-pressed={preset === selected} onClick={() => set({ bg: preset.bg, ink: preset.ink })}>
              <span className="note-swatch squircle" style={{ background: preset.bg, color: preset.ink }} aria-hidden>
                Aa
              </span>
              {preset.name}
            </button>
          ))}
        </div>
      </Group>

      <Group title="This Note" footer="Only for this note.">
        <Row label="Title" htmlFor={titleId}>
          <input id={titleId} className="field max-w-48" type="text" maxLength={80} placeholder="None" value={config.title} onChange={(e) => set({ title: e.target.value })} />
        </Row>
        <div className="flex min-h-11 items-center justify-between gap-4 px-3 py-1.5 text-[13px]">
          <ColourInput label="Background" value={config.bg} onChange={(bg) => set({ bg })} />
          <ColourInput label="Text" value={config.ink} onChange={(ink) => set({ ink })} />
        </div>
        <SliderRow
          label="Text size"
          value={config.scale}
          min={NOTE_SCALE[0]}
          max={NOTE_SCALE[1]}
          step={5}
          defaultValue={100}
          format={(v) => `${v}%`}
          onChange={(scale) => set({ scale })}
        />
        <SegmentedRow label="Weight" value={`${config.weight}`} onChange={(weight) => set({ weight: Number(weight) as NoteWeight })} options={WEIGHTS} />
        <SegmentedRow<NoteAlign>
          label="Alignment"
          value={config.align}
          onChange={(align) => set({ align })}
          options={[
            { value: 'left', label: '', icon: <AlignLeft size={15} strokeWidth={2} aria-label="Left" /> },
            { value: 'center', label: '', icon: <AlignCenter size={15} strokeWidth={2} aria-label="Centre" /> },
            { value: 'right', label: '', icon: <AlignRight size={15} strokeWidth={2} aria-label="Right" /> },
          ]}
        />
      </Group>
    </>
  )
}
