import { DEFAULT_SETTINGS, LIMITS } from '../../../state/settings'
import { Disclosure, Group, SegmentedRow, SliderRow, ToggleRow } from '../../../ui/controls'
import { useSettings } from '../../../state/settings'
import { useSection } from '../useSection'

const px = (v: number) => `${v} px`
const L = LIMITS.grid
const D = DEFAULT_SETTINGS.grid

export function LayoutSection() {
  const [grid, set] = useSection('grid')
  const resetSection = useSettings((s) => s.resetSection)

  return (
    <>
      <Group title="Grid">
        <SliderRow label="Columns" value={grid.columns} min={L.columns[0]} max={L.columns[1]} defaultValue={D.columns} onChange={(columns) => set({ columns })} />
        <SliderRow label="Visible rows" value={grid.rows} min={L.rows[0]} max={L.rows[1]} defaultValue={D.rows} onChange={(rows) => set({ rows })} />
        <SliderRow label="Icon size" value={grid.iconSize} min={L.iconSize[0]} max={L.iconSize[1]} defaultValue={D.iconSize} format={px} onChange={(iconSize) => set({ iconSize })} />
        <SliderRow label="Horizontal spacing" value={grid.gapX} min={L.gapX[0]} max={L.gapX[1]} defaultValue={D.gapX} format={px} onChange={(gapX) => set({ gapX })} />
        <SliderRow label="Vertical spacing" value={grid.gapY} min={L.gapY[0]} max={L.gapY[1]} defaultValue={D.gapY} format={px} onChange={(gapY) => set({ gapY })} />
      </Group>

      <Group title="Icons">
        <SegmentedRow
          label="Background"
          value={grid.plate}
          onChange={(plate) => set({ plate })}
          options={[
            { value: 'frosted', label: 'Frosted' },
            { value: 'adaptive', label: 'Glass' },
            { value: 'none', label: 'None' },
          ]}
        />
        {grid.plate !== 'none' && (
          <SliderRow label="Background opacity" value={grid.plateOpacity} min={L.plateOpacity[0]} max={L.plateOpacity[1]} defaultValue={D.plateOpacity} format={(v) => `${v}%`} onChange={(plateOpacity) => set({ plateOpacity })} />
        )}
        {/* Stored as a CSS radius (50% = fully round) but shown from 0% square to 100% round. */}
        <SliderRow label="Corner radius" value={grid.iconRadius} min={L.iconRadius[0]} max={L.iconRadius[1]} step={0.5} defaultValue={D.iconRadius} format={(v) => `${Math.round(v * 2)}%`} onChange={(iconRadius) => set({ iconRadius })} />
        <SegmentedRow
          label="On hover"
          value={grid.hover}
          onChange={(hover) => set({ hover })}
          options={[
            { value: 'lift', label: 'Lift' },
            { value: 'magnify', label: 'Magnify' },
            { value: 'none', label: 'None' },
          ]}
        />
      </Group>

      <Group title="Names">
        <ToggleRow label="Show names" checked={grid.showLabels} onChange={(showLabels) => set({ showLabels })} />
        {grid.showLabels && (
          <>
            <SliderRow label="Text size" value={grid.labelSize} min={L.labelSize[0]} max={L.labelSize[1]} step={0.5} defaultValue={D.labelSize} format={px} onChange={(labelSize) => set({ labelSize })} />
            <SegmentedRow
              label="Color"
              value={grid.labelColor}
              onChange={(labelColor) => set({ labelColor })}
              options={[
                { value: 'auto', label: 'Auto' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
                { value: 'custom', label: 'Custom' },
              ]}
            />
            {grid.labelColor === 'custom' && (
              <label className="flex min-h-11 items-center justify-between px-3">
                <span>Custom color</span>
                <input
                  type="color"
                  value={grid.labelCustomColor}
                  onChange={(e) => set({ labelCustomColor: e.target.value })}
                  className="h-6 w-10 cursor-pointer rounded-md border-0 bg-transparent p-0"
                />
              </label>
            )}
          </>
        )}
      </Group>

      <Group>
        <Disclosure label="Position">
          <SegmentedRow
            label="Alignment"
            value={grid.align}
            onChange={(align) => set({ align })}
            options={[
              { value: 'start', label: 'Left' },
              { value: 'center', label: 'Center' },
              { value: 'end', label: 'Right' },
            ]}
          />
          <SliderRow label="Vertical position" value={grid.offsetY} min={L.offsetY[0]} max={L.offsetY[1]} defaultValue={D.offsetY} format={(v) => (v > 0 ? `+${v}` : String(v))} onChange={(offsetY) => set({ offsetY })} />
          <SliderRow label="Maximum width" value={grid.maxWidth} min={L.maxWidth[0]} max={L.maxWidth[1]} step={10} defaultValue={D.maxWidth} format={px} onChange={(maxWidth) => set({ maxWidth })} />
        </Disclosure>
      </Group>

      <button type="button" className="btn self-start" onClick={() => resetSection('grid')}>
        Reset Layout
      </button>
    </>
  )
}
