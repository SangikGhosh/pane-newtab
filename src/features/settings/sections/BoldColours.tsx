import { ChevronRight, RotateCcw } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useState } from 'react'
import { spring } from '../../../design/motion'
import { DEFAULT_SETTINGS, type Settings } from '../../../state/settings'
import { Group, Segmented, SliderRow } from '../../../ui/controls'
import { BOLD_PRESETS, cssPaint, formatPaint, GRADIENTS, hexOf, parsePaint, SOLIDS, type BoldColours, type Paint } from '../../clock/boldColours'
import { ClockFace } from '../../clock/faces'
import { useNow } from '../../clock/time'
import { useSection } from '../useSection'

type Part = keyof BoldColours

const PARTS: { part: Part; key: 'boldTime' | 'boldDots' | 'boldDay'; label: string }[] = [
  { part: 'time', key: 'boldTime', label: 'Time' },
  { part: 'dots', key: 'boldDots', label: 'Dots' },
  { part: 'day', key: 'boldDay', label: 'Weekday' },
]

const coloursOf = (clock: Settings['clock']): BoldColours => ({ time: clock.boldTime, dots: clock.boldDots, day: clock.boldDay })
const asSettings = ({ time, dots, day }: BoldColours) => ({ boldTime: time, boldDots: dots, boldDay: day })

/** The Bold clock's colour presets, each shown as the clock itself, and its three paints to fine-tune. */
export function BoldColoursSettings() {
  const [clock, set] = useSection('clock')
  const now = useNow(false)
  const [open, setOpen] = useState<Part | null>(null)
  const current = coloursOf(clock)
  const selected = BOLD_PRESETS.find((p) => p.time === current.time && p.dots === current.dots && p.day === current.day)
  const isDefault = selected === BOLD_PRESETS[0]

  return (
    <>
      <Group title="Colours" card={false} footer={selected ? undefined : 'Custom colours: choose a preset to start again from it.'}>
        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Colour presets">
          {BOLD_PRESETS.map((preset) => (
            <button key={preset.name} type="button" className="clock-option" aria-pressed={preset === selected} onClick={() => set(asSettings(preset))}>
              <span className="grid h-[66px] place-items-center">
                <ClockFace style="bold-digital" unit="58px" now={now} clock={{ ...clock, ...asSettings(preset) }} preview />
              </span>
              {preset.name}
            </button>
          ))}
        </div>
      </Group>

      <Group title="Customise" footer="Changes start from the preset above and show on the clock at once.">
        {PARTS.map(({ part, key, label }) => (
          <PaintRow
            key={part}
            label={label}
            paint={parsePaint(clock[key], DEFAULT_SETTINGS.clock[key])}
            open={open === part}
            onToggle={() => setOpen(open === part ? null : part)}
            onChange={(paint) => set({ [key]: formatPaint(paint) })}
          />
        ))}
      </Group>

      <button
        type="button"
        className="btn -mt-2 self-start"
        disabled={isDefault}
        onClick={() => {
          set(asSettings(BOLD_PRESETS[0]!))
          setOpen(null)
        }}
      >
        <RotateCcw size={14} strokeWidth={1.9} aria-hidden />
        Reset Colours
      </button>
    </>
  )
}

function PaintRow({ label, paint, open, onToggle, onChange }: { label: string; paint: Paint; open: boolean; onToggle: () => void; onChange: (paint: Paint) => void }) {
  return (
    <div>
      <button type="button" className="flex min-h-11 w-full items-center justify-between gap-4 px-3 py-1.5 text-left" aria-expanded={open} onClick={onToggle}>
        {label}
        <span className="text-secondary flex items-center gap-2 text-[12px]">
          {paint.to ? 'Gradient' : paint.from === 'ink' ? 'Ink' : paint.from.toUpperCase()}
          <span className="paint-swatch is-small" style={{ background: cssPaint(paint) }} aria-hidden />
          <ChevronRight size={14} strokeWidth={2.2} className="transition-transform duration-300 ease-[var(--ease-spring)]" style={{ transform: open ? 'rotate(90deg)' : undefined }} aria-hidden />
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <m.div
            className="overflow-hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={spring.default}
          >
            <PaintEditor label={label} paint={paint} onChange={onChange} />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function PaintEditor({ label, paint, onChange }: { label: string; paint: Paint; onChange: (paint: Paint) => void }) {
  const gradient = Boolean(paint.to)
  const [first] = GRADIENTS
  return (
    <div className="flex flex-col gap-3 px-3 pt-1 pb-3">
      <Segmented
        label={`${label} fill`}
        value={gradient ? 'gradient' : 'solid'}
        onChange={(fill) => onChange(fill === 'solid' ? { from: paint.from, angle: 0 } : { from: first!.from, to: first!.to, angle: 135 })}
        options={[
          { value: 'solid', label: 'Solid' },
          { value: 'gradient', label: 'Gradient' },
        ]}
      />

      {gradient ? (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label={`${label} gradients`}>
            {GRADIENTS.map((g) => (
              <button
                key={g.name}
                type="button"
                className="paint-swatch"
                title={g.name}
                aria-label={g.name}
                aria-pressed={paint.from === g.from && paint.to === g.to}
                style={{ background: `linear-gradient(135deg, ${g.from}, ${g.to})` }}
                onClick={() => onChange({ ...paint, from: g.from, to: g.to })}
              />
            ))}
          </div>
          <div className="flex items-center gap-3 text-[12px]">
            <ColourInput label="From" value={paint.from} onChange={(from) => onChange({ ...paint, from })} />
            <ColourInput label="To" value={paint.to!} onChange={(to) => onChange({ ...paint, to })} />
          </div>
          <div className="-mx-3 -mb-1.5">
            <SliderRow label="Direction" value={paint.angle} min={0} max={345} step={15} defaultValue={135} format={(v) => `${v}°`} onChange={(angle) => onChange({ ...paint, angle })} />
          </div>
        </>
      ) : (
        <div className="flex flex-wrap gap-2" role="group" aria-label={`${label} colours`}>
          {SOLIDS.map((s) => (
            <button
              key={s.name}
              type="button"
              className="paint-swatch"
              title={s.value === 'ink' ? 'Ink: white on glass' : s.name}
              aria-label={s.name}
              aria-pressed={paint.from === s.value}
              style={{ background: hexOf(s.value) }}
              onClick={() => onChange({ from: s.value, angle: 0 })}
            />
          ))}
          <label className="paint-swatch is-custom" title="Custom colour" data-selected={!SOLIDS.some((s) => s.value === paint.from) || undefined}>
            <input type="color" aria-label="Custom colour" value={hexOf(paint.from)} onChange={(e) => onChange({ from: e.target.value, angle: 0 })} />
          </label>
        </div>
      )}
    </div>
  )
}

export function ColourInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="text-secondary flex items-center gap-2">
      <span className="paint-swatch is-custom" style={{ background: value }}>
        <input type="color" aria-label={`${label} colour`} value={value} onChange={(e) => onChange(e.target.value)} />
      </span>
      {label}
      <span className="font-mono text-[11px] uppercase">{value}</span>
    </label>
  )
}
