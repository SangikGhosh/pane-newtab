import { AnimatePresence } from 'motion/react'
import { Globe, ImagePlus, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { releaseAsset } from '../../../lib/assets'
import { DEFAULT_SETTINGS, DEFAULT_WALLPAPER_ID, LIMITS, useSettings } from '../../../state/settings'
import { toast } from '../../../state/ui'
import { BUNDLED_WALLPAPERS, findWallpaper, useWallpapers, type WallpaperMeta } from '../../../state/wallpapers'
import { Disclosure, Group, SegmentedRow, SliderRow } from '../../../ui/controls'
import { addWallpapers } from '../../wallpaper/addWallpaper'
import { thumbSrc } from '../../wallpaper/source'
import { WallpaperBrowser } from '../../wallpaper/WallpaperBrowser'
import { useSection } from '../useSection'

const L = LIMITS.wallpaper
const D = DEFAULT_SETTINGS.wallpaper
const ADJUSTMENT_KEYS = ['fit', 'blur', 'dim', 'brightness', 'contrast', 'saturation', 'scale', 'positionX', 'positionY']
const percent = (v: number) => `${v}%`

/** Hides the wallpaper at once but deletes its data only after the undo window. */
function removeWallpaper(meta: WallpaperMeta) {
  const wasActive = useSettings.getState().settings.wallpaper.activeId === meta.id
  const index = useWallpapers.getState().user.findIndex((w) => w.id === meta.id)
  useWallpapers.setState((s) => ({ user: s.user.filter((w) => w.id !== meta.id) }))
  if (wasActive) useSettings.getState().update('wallpaper', { activeId: DEFAULT_WALLPAPER_ID })
  let undone = false
  toast('Wallpaper removed', {
    action: {
      label: 'Undo',
      run: () => {
        undone = true
        useWallpapers.setState((s) => {
          const user = [...s.user]
          user.splice(index, 0, meta)
          return { user }
        })
        if (wasActive) useSettings.getState().update('wallpaper', { activeId: meta.id })
      },
    },
  })
  window.setTimeout(() => {
    if (undone) return
    releaseAsset('wallpapers', meta.id)
    releaseAsset('thumbs', meta.id)
    void useWallpapers.getState().remove(meta.id)
  }, 6000)
}

function Thumb({ meta, active, onSelect }: { meta: WallpaperMeta; active: boolean; onSelect: () => void }) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    let cancelled = false
    void thumbSrc(meta).then((url) => !cancelled && setSrc(url))
    return () => {
      cancelled = true
    }
  }, [meta])

  return (
    <div className="group relative">
      <button
        type="button"
        aria-label={`Use ${meta.name}`}
        aria-pressed={active}
        onClick={onSelect}
        className="wallpaper-thumb shape-group block aspect-[16/10] w-full overflow-hidden bg-cover bg-center"
        style={{ backgroundImage: `url("${meta.placeholder}")` }}
      >
        {src && <img src={src} alt="" draggable={false} className="size-full object-cover" />}
      </button>
      {meta.source === 'user' && (
        <button
          type="button"
          aria-label={`Remove ${meta.name}`}
          onClick={() => removeWallpaper(meta)}
          className="material mat-float absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
        >
          <X size={11} strokeWidth={2.4} aria-hidden />
        </button>
      )}
    </div>
  )
}

export function WallpaperSection() {
  const [wp, set] = useSection('wallpaper')
  const user = useWallpapers((s) => s.user)
  const resetSection = useSettings((s) => s.resetSection)
  const fileRef = useRef<HTMLInputElement>(null)
  const [browsing, setBrowsing] = useState(false)
  const credit = findWallpaper(wp.activeId, user)?.credit

  return (
    <>
      <section className="flex flex-col gap-2">
        <div className="grid grid-cols-3 gap-2.5">
          {[...BUNDLED_WALLPAPERS, ...user].map((meta) => (
            <Thumb key={meta.id} meta={meta} active={meta.id === wp.activeId} onSelect={() => set({ activeId: meta.id })} />
          ))}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="wallpaper-thumb shape-group text-secondary flex aspect-[16/10] flex-col items-center justify-center gap-1 bg-[rgb(var(--ink)/0.06)] text-[11.5px] hover:bg-[rgb(var(--ink)/0.1)]"
          >
            <ImagePlus size={17} strokeWidth={1.7} aria-hidden />
            Add Image
          </button>
          <button
            type="button"
            onClick={() => setBrowsing(true)}
            className="wallpaper-thumb shape-group text-secondary flex aspect-[16/10] flex-col items-center justify-center gap-1 bg-[rgb(var(--ink)/0.06)] text-[11.5px] hover:bg-[rgb(var(--ink)/0.1)]"
          >
            <Globe size={17} strokeWidth={1.7} aria-hidden />
            Browse Online
          </button>
        </div>
        {credit && (
          <p className="text-secondary px-1 text-[11.5px]">
            Photo by{' '}
            <a href={credit.authorUrl} target="_blank" rel="noreferrer" className="hover:underline">
              {credit.author}
            </a>{' '}
            on{' '}
            <a href={credit.url} target="_blank" rel="noreferrer" className="hover:underline">
              {credit.source}
            </a>
          </p>
        )}
        <p className="text-tertiary px-1 text-[11.5px]">You can also drop images anywhere on the page. They stay on this device.</p>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) void addWallpapers(e.target.files)
            e.target.value = ''
          }}
        />
      </section>

      {/* Portaled: the panel's transform and backdrop-filter would contain a fixed-position modal. */}
      {createPortal(<AnimatePresence>{browsing && <WallpaperBrowser onClose={() => setBrowsing(false)} />}</AnimatePresence>, document.body)}

      <Group>
        <SegmentedRow
          label="Fit"
          value={wp.fit}
          onChange={(fit) => set({ fit })}
          options={[
            { value: 'cover', label: 'Fill' },
            { value: 'contain', label: 'Fit' },
            { value: 'fill', label: 'Stretch' },
          ]}
        />
      </Group>

      <Group title="Adjustments">
        <SliderRow label="Blur" value={wp.blur} min={L.blur[0]} max={L.blur[1]} defaultValue={D.blur} format={(v) => `${v} px`} onChange={(blur) => set({ blur })} />
        <SliderRow label="Dim" value={wp.dim} min={L.dim[0]} max={L.dim[1]} defaultValue={D.dim} format={percent} onChange={(dim) => set({ dim })} />
        <SliderRow label="Brightness" value={wp.brightness} min={L.brightness[0]} max={L.brightness[1]} defaultValue={D.brightness} format={percent} onChange={(brightness) => set({ brightness })} />
        <SliderRow label="Contrast" value={wp.contrast} min={L.contrast[0]} max={L.contrast[1]} defaultValue={D.contrast} format={percent} onChange={(contrast) => set({ contrast })} />
        <SliderRow label="Saturation" value={wp.saturation} min={L.saturation[0]} max={L.saturation[1]} defaultValue={D.saturation} format={percent} onChange={(saturation) => set({ saturation })} />
        <Disclosure label="Scale and position">
          <SliderRow label="Scale" value={wp.scale} min={L.scale[0]} max={L.scale[1]} defaultValue={D.scale} format={percent} onChange={(scale) => set({ scale })} />
          <SliderRow label="Horizontal" value={wp.positionX} min={L.positionX[0]} max={L.positionX[1]} defaultValue={D.positionX} format={percent} onChange={(positionX) => set({ positionX })} />
          <SliderRow label="Vertical" value={wp.positionY} min={L.positionY[0]} max={L.positionY[1]} defaultValue={D.positionY} format={percent} onChange={(positionY) => set({ positionY })} />
        </Disclosure>
      </Group>

      <button type="button" className="btn self-start" onClick={() => resetSection('wallpaper', ADJUSTMENT_KEYS)}>
        Reset Adjustments
      </button>
    </>
  )
}
