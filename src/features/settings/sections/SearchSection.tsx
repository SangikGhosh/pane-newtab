import { useEffect, useState } from 'react'
import { DEFAULT_SETTINGS, LIMITS } from '../../../state/settings'
import { Disclosure, Group, SegmentedRow, SliderRow, ToggleRow } from '../../../ui/controls'
import { chromeFaviconUrl, monogramStyle, resolveIcon } from '../../shortcuts/favicon'
import { useSection } from '../useSection'

const px = (v: number) => `${v} px`

// `icon` is set where the site serves no icon at the standard paths that resolveIcon tries.
const ENGINES: { name: string; home: string; url: string; icon?: string }[] = [
  { name: 'Google', home: 'https://www.google.com/', url: 'https://www.google.com/search?q=%s' },
  { name: 'Bing', home: 'https://www.bing.com/', url: 'https://www.bing.com/search?q=%s' },
  { name: 'DuckDuckGo', home: 'https://duckduckgo.com/', url: 'https://duckduckgo.com/?q=%s' },
  { name: 'Brave', home: 'https://search.brave.com/', url: 'https://search.brave.com/search?q=%s', icon: 'https://brave.com/static-assets/images/brave-favicon.png' },
  { name: 'Ecosia', home: 'https://www.ecosia.org/', url: 'https://www.ecosia.org/search?q=%s' },
  { name: 'Startpage', home: 'https://www.startpage.com/', url: 'https://www.startpage.com/do/search?q=%s', icon: 'https://www.startpage.com/sp/cdn/favicons/apple-icon-180x180.png' },
  { name: 'Perplexity', home: 'https://www.perplexity.ai/', url: 'https://www.perplexity.ai/search?q=%s' },
  { name: 'Kagi', home: 'https://kagi.com/', url: 'https://kagi.com/search?q=%s' },
]

// Resolved once per page load: the section can be opened many times.
const iconCache = new Map<string, Promise<string | null>>()

function engineIcon(home: string): Promise<string | null> {
  let icon = iconCache.get(home)
  if (!icon) {
    icon = resolveIcon(home).then((resolved) =>
      resolved.kind === 'touch' || resolved.kind === 'favicon' ? resolved.src : resolved.kind === 'chrome' ? chromeFaviconUrl(home) : null,
    )
    iconCache.set(home, icon)
  }
  return icon
}

function EngineIcon({ name, home, icon }: { name: string; home: string; icon?: string }) {
  const [src, setSrc] = useState<string | null>(icon ?? null)
  useEffect(() => {
    if (icon) return
    let live = true
    void engineIcon(home).then((url) => live && setSrc(url))
    return () => {
      live = false
    }
  }, [home, icon])
  if (src) return <img src={src} alt="" draggable={false} className="engine-icon" onError={() => setSrc(null)} />
  return (
    <span className="engine-icon grid place-items-center text-[11px] font-semibold text-white" style={monogramStyle(home)}>
      {name[0]}
    </span>
  )
}

export function SearchSection() {
  const [search, set] = useSection('search')
  const defaults = DEFAULT_SETTINGS.search
  const customInvalid = search.engine === 'custom' && !/^https?:\/\/.+%s/.test(search.customUrl)

  return (
    <>
      <Group>
        <ToggleRow label="Show search bar" checked={search.visible} onChange={(visible) => set({ visible })} />
      </Group>
      {search.visible && (
        <>
          <Group title="Size">
            <SliderRow label="Width" value={search.width} min={LIMITS.search.width[0]} max={LIMITS.search.width[1]} step={4} defaultValue={defaults.width} format={px} onChange={(width) => set({ width })} />
            <SliderRow label="Height" value={search.height} min={LIMITS.search.height[0]} max={LIMITS.search.height[1]} defaultValue={defaults.height} format={px} onChange={(height) => set({ height })} />
            <SliderRow label="Glass" value={search.glass} min={LIMITS.search.glass[0]} max={LIMITS.search.glass[1]} defaultValue={defaults.glass} format={(v) => `${v}%`} onChange={(glass) => set({ glass })} />
          </Group>
          <Group
            title="Behavior"
            footer={search.engine === 'default' ? 'Searches use the engine chosen in your browser settings.' : undefined}
          >
            <ToggleRow label="Open web addresses directly" checked={search.openUrls} onChange={(openUrls) => set({ openUrls })} />
            <SegmentedRow
              label="Open results in"
              value={search.openIn}
              onChange={(openIn) => set({ openIn })}
              options={[
                { value: 'current', label: 'Same Tab' },
                { value: 'new', label: 'New Tab' },
              ]}
            />
            <Disclosure label="Search engine">
              <SegmentedRow
                label="Engine"
                value={search.engine}
                onChange={(engine) => set({ engine })}
                options={[
                  { value: 'default', label: 'Browser Default' },
                  { value: 'custom', label: 'Custom' },
                ]}
              />
              {search.engine === 'custom' && (
                <div className="flex flex-col gap-3 px-3 pt-2.5 pb-3">
                  <div role="group" aria-label="Popular search engines" className="grid grid-cols-4 gap-1">
                    {ENGINES.map((engine) => (
                      <button
                        key={engine.name}
                        type="button"
                        aria-pressed={search.customUrl === engine.url}
                        className="engine-option"
                        onClick={() => set({ customUrl: engine.url })}
                      >
                        <EngineIcon name={engine.name} home={engine.home} icon={engine.icon} />
                        <span className="max-w-full truncate">{engine.name}</span>
                      </button>
                    ))}
                  </div>
                  <label className="flex flex-col gap-1.5">
                    <span>Custom address</span>
                    <input
                      className="field"
                      type="url"
                      spellCheck={false}
                      value={search.customUrl}
                      aria-invalid={customInvalid}
                      onChange={(e) => set({ customUrl: e.target.value })}
                    />
                    <span className={`text-[11.5px] ${customInvalid ? 'text-[rgb(var(--danger))]' : 'text-tertiary'}`}>
                      Pick an engine above, or enter any address and use %s where the search text goes.
                    </span>
                  </label>
                </div>
              )}
            </Disclosure>
          </Group>
        </>
      )}
    </>
  )
}
