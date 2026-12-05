import { Monitor, Moon, Sparkles, Sun } from 'lucide-react'
import { DEFAULT_SETTINGS, LIMITS } from '../../../state/settings'
import { Group, Segmented, SliderRow, ToggleRow } from '../../../ui/controls'
import { useSection } from '../useSection'

const percent = (v: number) => `${v}%`

export function AppearanceSection() {
  const [appearance, set] = useSection('appearance')
  const defaults = DEFAULT_SETTINGS.appearance

  return (
    <>
      <Group
        title="Theme"
        card={false}
        footer={appearance.theme === 'wallpaper' ? 'Glass and text adapt to the brightness of your wallpaper.' : undefined}
      >
        <Segmented
          label="Theme"
          value={appearance.theme}
          onChange={(theme) => set({ theme })}
          options={[
            { value: 'wallpaper', label: 'Adaptive', icon: <Sparkles size={13} aria-hidden /> },
            { value: 'light', label: 'Light', icon: <Sun size={13} aria-hidden /> },
            { value: 'dark', label: 'Dark', icon: <Moon size={13} aria-hidden /> },
            { value: 'system', label: 'System', icon: <Monitor size={13} aria-hidden /> },
          ]}
        />
      </Group>
      <Group title="Glass">
        <SliderRow
          label="Opacity"
          value={appearance.translucency}
          min={LIMITS.appearance.translucency[0]}
          max={LIMITS.appearance.translucency[1]}
          defaultValue={defaults.translucency}
          format={percent}
          onChange={(translucency) => set({ translucency })}
        />
        <SliderRow
          label="Blur"
          value={appearance.blur}
          min={LIMITS.appearance.blur[0]}
          max={LIMITS.appearance.blur[1]}
          defaultValue={defaults.blur}
          format={percent}
          onChange={(blur) => set({ blur })}
        />
        <ToggleRow label="Liquid refraction" checked={appearance.liquid} onChange={(liquid) => set({ liquid })} />
        <ToggleRow label="Tint from wallpaper" checked={appearance.wallpaperTint} onChange={(wallpaperTint) => set({ wallpaperTint })} />
        <ToggleRow
          label="Reduce transparency"
          checked={appearance.reduceTransparency}
          onChange={(reduceTransparency) => set({ reduceTransparency })}
        />
      </Group>
    </>
  )
}
