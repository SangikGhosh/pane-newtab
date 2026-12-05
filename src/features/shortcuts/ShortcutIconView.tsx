import { useEffect, useRef, useState } from 'react'
import { useLiquidGlass } from '../../lib/liquidGlass'
import { assetUrl } from '../../lib/assets'
import { useSettings } from '../../state/settings'
import { useShortcuts, type Shortcut, type ShortcutIcon } from '../../state/shortcuts'
import { chromeFaviconUrl, monogramStyle, needsResolve, resolveIcon } from './favicon'

type Source = { src: string; fit: 'cover' | 'inset' }

const resolving = new Set<string>()

/** Ordered candidates; a failed image falls through to the next, ending at the monogram. */
function candidates(url: string, icon: ShortcutIcon | undefined, customSrc: string | null): Source[] {
  const list: Source[] = []
  if (icon?.kind === 'custom' && customSrc) list.push({ src: customSrc, fit: 'cover' })
  if (icon?.kind === 'touch') list.push({ src: icon.src, fit: 'cover' })
  if (icon?.kind === 'favicon') list.push({ src: icon.src, fit: 'inset' })
  const cached = chromeFaviconUrl(url, 128)
  if (cached && icon?.kind !== 'monogram' && icon !== undefined) list.push({ src: cached, fit: 'inset' })
  return list
}

export function ShortcutIconView({ shortcut, persist = true }: { shortcut: Pick<Shortcut, 'url' | 'title' | 'icon'> & { id?: string }; persist?: boolean }) {
  const plate = useSettings((s) => s.settings.grid.plate)
  const { id, url, title, icon } = shortcut
  const [customSrc, setCustomSrc] = useState<string | null>(null)
  const [step, setStep] = useState(0)
  const plateRef = useRef<HTMLSpanElement>(null)
  useLiquidGlass(plateRef, { active: plate === 'adaptive', press: true })

  useEffect(() => {
    setStep(0)
    if (icon?.kind !== 'custom') return setCustomSrc(null)
    let cancelled = false
    void assetUrl('icons', icon.assetId).then((src) => !cancelled && setCustomSrc(src))
    return () => {
      cancelled = true
    }
  }, [icon])

  // Shortcuts added by import or first run have no icon yet: resolve once and remember it.
  useEffect(() => {
    if (!needsResolve(icon) || !persist || !id || resolving.has(id)) return
    resolving.add(id)
    void resolveIcon(url)
      .then((resolved) => useShortcuts.getState().update(id, { icon: resolved }))
      .finally(() => resolving.delete(id))
  }, [icon, id, url, persist])

  const source = candidates(url, icon, customSrc)[step]

  return (
    <span ref={plateRef} className={`tile-icon squircle plate-${plate} ${plate === 'adaptive' ? 'material glass-clear' : ''}`}>
      {source ? (
        <img
          key={source.src}
          src={source.src}
          alt=""
          draggable={false}
          decoding="async"
          className={source.fit === 'cover' ? 'icon-img-cover' : 'icon-img-inset'}
          onError={() => setStep((s) => s + 1)}
        />
      ) : (
        <span className="icon-monogram" style={monogramStyle(new URL(url).hostname)} aria-hidden>
          {(title || new URL(url).hostname.replace(/^www\./, '')).charAt(0).toUpperCase()}
        </span>
      )}
    </span>
  )
}
