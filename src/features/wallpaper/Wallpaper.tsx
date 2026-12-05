import { useEffect, useRef, useState } from 'react'
import { releaseAsset } from '../../lib/assets'
import { DEFAULT_WALLPAPER_ID, useSettings } from '../../state/settings'
import { toast } from '../../state/ui'
import { BUNDLED_WALLPAPERS, findWallpaper, useWallpapers, type WallpaperMeta } from '../../state/wallpapers'
import { wallpaperSrc } from './source'

interface Layer {
  meta: WallpaperMeta
  src: string
  visible: boolean
}

/*
 * Full-screen wallpaper. The image is decoded off-screen before it is shown, then faded in
 * over the previous one; the placeholder painted by boot.js covers the gap on first load.
 * Adjustments are CSS filters on the layer (non-destructive); dimming is a separate overlay
 * so it never blurs or shifts colour.
 */
export function Wallpaper() {
  const activeId = useSettings((s) => s.settings.wallpaper.activeId)
  const user = useWallpapers((s) => s.user)
  const meta = findWallpaper(activeId, user) ?? BUNDLED_WALLPAPERS[0]!
  const [layers, setLayers] = useState<Layer[]>([])
  const firstLoad = useRef(true)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const src = await wallpaperSrc(meta)
      const image = new Image()
      try {
        if (!src) throw new Error('missing')
        image.src = src
        await image.decode()
      } catch {
        if (cancelled) return
        toast('That wallpaper couldn’t be loaded, so the default is back.', { tone: 'error' })
        useSettings.getState().update('wallpaper', { activeId: DEFAULT_WALLPAPER_ID })
        return
      }
      if (cancelled) return
      setLayers((prev) => (prev.at(-1)?.src === src ? prev : [...prev.slice(-1), { meta, src, visible: false }]))
      // Two frames so the new layer paints at opacity 0 before transitioning in.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => !cancelled && setLayers((prev) => prev.map((l) => (l.src === src ? { ...l, visible: true } : l)))),
      )
    })()
    return () => {
      cancelled = true
    }
  }, [meta])

  const settle = () => {
    firstLoad.current = false
    setLayers((prev) => {
      for (const old of prev.slice(0, -1)) if (old.meta.source === 'user') releaseAsset('wallpapers', old.meta.id)
      return prev.slice(-1)
    })
  }

  return (
    <div className="wallpaper" aria-hidden>
      <div className="wallpaper-canvas">
        {layers.map((layer, i) => (
          <img
            key={layer.src}
            src={layer.src}
            alt=""
            decoding="async"
            draggable={false}
            style={{
              opacity: layer.visible ? 1 : 0,
              transition: `opacity ${firstLoad.current ? 240 : 700}ms cubic-bezier(0.4, 0, 0.2, 1)`,
            }}
            onTransitionEnd={i === layers.length - 1 ? settle : undefined}
          />
        ))}
      </div>
      <div className="wallpaper-dim" />
    </div>
  )
}
