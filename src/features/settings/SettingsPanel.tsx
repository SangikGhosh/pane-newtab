import { AnimatePresence, m } from 'motion/react'
import { AudioLines, Expand, Image, LayoutDashboard, LayoutGrid, Palette, Search, Settings2, Shrink, Wrench, X, type LucideIcon } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, type ComponentType, type CSSProperties } from 'react'
import { spring } from '../../design/motion'
import { useLiquidGlass } from '../../lib/liquidGlass'
import { useEscape } from '../../lib/useEscape'
import { useScrollFade } from '../../lib/useScrollFade'
import { useSettings } from '../../state/settings'
import { useUI, type SettingsSection } from '../../state/ui'
import { AdvancedSection } from './sections/AdvancedSection'
import { AppearanceSection } from './sections/AppearanceSection'
import { GeneralSection } from './sections/GeneralSection'
import { LayoutSection } from './sections/LayoutSection'
import { MediaSection } from './sections/MediaSection'
import { SearchSection } from './sections/SearchSection'
import { WallpaperSection } from './sections/WallpaperSection'
import { WidgetsSection } from './sections/WidgetsSection'

const SECTIONS: { id: SettingsSection; label: string; icon: LucideIcon; Content: ComponentType }[] = [
  { id: 'general', label: 'General', icon: Settings2, Content: GeneralSection },
  { id: 'wallpaper', label: 'Wallpaper', icon: Image, Content: WallpaperSection },
  { id: 'appearance', label: 'Appearance', icon: Palette, Content: AppearanceSection },
  { id: 'layout', label: 'Layout', icon: LayoutGrid, Content: LayoutSection },
  { id: 'search', label: 'Search', icon: Search, Content: SearchSection },
  { id: 'widgets', label: 'Widgets', icon: LayoutDashboard, Content: WidgetsSection },
  { id: 'media', label: 'Now Playing', icon: AudioLines, Content: MediaSection },
  { id: 'advanced', label: 'Advanced', icon: Wrench, Content: AdvancedSection },
]

export default function SettingsPanel() {
  const open = useUI((s) => s.settingsOpen)
  return <AnimatePresence>{open && <Panel />}</AnimatePresence>
}

/*
 * Non-modal: no scrim, so every change previews live on the page behind it.
 * Grows from the settings button (bottom-right) and returns to it on close.
 */
function Panel() {
  const ref = useRef<HTMLElement>(null)
  const section = useUI((s) => s.section)
  const setSection = useUI((s) => s.setSection)
  const close = useUI((s) => s.closeSettings)
  const simple = useSettings((s) => s.settings.clock.simple)
  const SimpleIcon = simple ? Shrink : Expand
  const simpleLabel = simple ? 'Exit Simple Mode' : 'Enter Simple Mode'
  const index = Math.max(0, SECTIONS.findIndex((s) => s.id === section))
  const current = SECTIONS[index]!
  const scrollRef = useScrollFade()

  useEscape(close)
  useLiquidGlass(ref)

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element
      const ui = useUI.getState()
      // A modal (such as the wallpaper browser) handles clicks outside itself.
      if (ui.editor || ui.menu || document.querySelector('[aria-modal="true"]') || ref.current?.contains(target)) return
      if (target.closest('[data-settings-toggle], [role="dialog"], [role="menu"], [role="status"]')) return
      close()
    }
    addEventListener('pointerdown', onPointerDown)
    return () => removeEventListener('pointerdown', onPointerDown)
  }, [close])

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-current="page"]')?.focus({ preventScroll: true })
  }, [])

  // Each section starts at the top, before paint, so switching never shows a clamped scroll jump.
  useLayoutEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [current.id, scrollRef])

  return (
    <m.aside
      ref={ref}
      role="dialog"
      aria-label="Settings"
      className="material mat-thick squircle shape-panel fixed right-4 bottom-16 z-30 flex h-[min(640px,calc(100dvh-88px))] w-[452px] max-w-[calc(100vw-32px)] overflow-hidden"
      style={{ transformOrigin: 'calc(100% - 18px) calc(100% + 30px)' }}
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94, transition: { ...spring.snappy } }}
      transition={spring.panel}
    >
      <nav
        aria-label="Settings sections"
        className="relative flex flex-col gap-1 border-r border-[rgb(var(--ink)/0.07)] p-2"
        style={{ '--rail-i': index } as CSSProperties}
      >
        <span className="rail-indicator" aria-hidden />
        {SECTIONS.map(({ id, label, icon: Icon }) => {
          const active = id === current.id
          return (
            <button
              key={id}
              type="button"
              data-tip={label}
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              onClick={() => setSection(id)}
              className={`rail-button ${active ? 'text-[rgb(var(--accent))]' : 'text-secondary hover:bg-[rgb(var(--ink)/0.06)] hover:text-[rgb(var(--ink)/0.8)]'}`}
            >
              <Icon size={18} strokeWidth={1.8} aria-hidden />
            </button>
          )
        })}
        <button
          type="button"
          data-tip={simpleLabel}
          aria-label={simpleLabel}
          aria-pressed={simple}
          onClick={() => useSettings.getState().update('clock', { simple: !simple })}
          className="rail-button mt-auto text-secondary hover:bg-[rgb(var(--ink)/0.06)] hover:text-[rgb(var(--ink)/0.8)]"
        >
          <SimpleIcon size={18} strokeWidth={1.8} aria-hidden />
        </button>
      </nav>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-13 shrink-0 items-center justify-between pr-3 pl-[var(--pad-panel)]">
          <h2 className="text-[15px] font-semibold tracking-[-0.012em]">{current.label}</h2>
          <button type="button" className="btn btn-quiet btn-icon text-secondary" aria-label="Close settings" onClick={close}>
            <X size={16} strokeWidth={2} />
          </button>
        </header>
        <div ref={scrollRef} className="panel-scroll scroll-fade flex-1">
          <div>
            <m.div
              key={current.id}
              className="flex flex-col gap-5"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
            >
              <current.Content />
            </m.div>
          </div>
        </div>
      </div>
    </m.aside>
  )
}
