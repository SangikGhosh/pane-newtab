import { Group, SegmentedRow, ToggleRow } from '../../../ui/controls'
import { useSection } from '../useSection'

export function GeneralSection() {
  const [general, setGeneral] = useSection('general')
  const [grid, setGrid] = useSection('grid')
  const [search, setSearch] = useSection('search')

  return (
    <>
      <Group title="Shortcuts">
        <SegmentedRow
          label="Open in"
          value={general.openIn}
          onChange={(openIn) => setGeneral({ openIn })}
          options={[
            { value: 'current', label: 'Same Tab' },
            { value: 'new', label: 'New Tab' },
          ]}
        />
        <ToggleRow label="Show names" checked={grid.showLabels} onChange={(showLabels) => setGrid({ showLabels })} />
      </Group>
      <Group title="Search">
        <ToggleRow label="Show search bar" checked={search.visible} onChange={(visible) => setSearch({ visible })} />
      </Group>
      <Group title="Motion" footer="System follows the reduced motion setting of your device.">
        <SegmentedRow
          label="Animations"
          value={general.motion}
          onChange={(motion) => setGeneral({ motion })}
          options={[
            { value: 'system', label: 'System' },
            { value: 'reduced', label: 'Reduced' },
            { value: 'full', label: 'Full' },
          ]}
        />
      </Group>
      <Group title="Keyboard">
        {[
          ['Search', '/  or  ⌘K'],
          ['Start typing', 'searches'],
          ['Reorder a shortcut', 'Space, arrows'],
          ['Shortcut options', 'Right-click'],
        ].map(([label, keys]) => (
          <div key={label} className="flex min-h-10 items-center justify-between px-3">
            <span>{label}</span>
            <span className="text-secondary text-[12px]">{keys}</span>
          </div>
        ))}
      </Group>
    </>
  )
}
