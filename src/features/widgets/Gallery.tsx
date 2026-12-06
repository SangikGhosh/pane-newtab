import { AnimatePresence } from 'motion/react'
import { X } from 'lucide-react'
import { useEffect, useId, useMemo, useState, type ComponentType } from 'react'
import { useBoardUI } from '../../state/board'
import { useSettings } from '../../state/settings'
import { useUI } from '../../state/ui'
import { newWidget } from '../../state/widgets'
import { Dialog } from '../../ui/Dialog'
import { boardMetrics } from '../board/geometry'
import { addWidget } from './actions'
import { WIDGET_DEFS, widgetSpan, type WidgetType } from './defs'
import { REGISTRY, type WidgetProps } from './registry'

const PREVIEW = { w: 150, h: 92 }

/** The Battery API resolves on desktops too, so a battery is "reported" when it resolves at all. */
function useHasBattery(): boolean {
  const [has, setHas] = useState(false)
  useEffect(() => {
    let live = true
    const getBattery = (navigator as Navigator & { getBattery?: () => Promise<unknown> }).getBattery
    void getBattery?.call(navigator).then(() => live && setHas(true), () => {})
    return () => {
      live = false
    }
  }, [])
  return has
}

/** The widget as it would be added, drawn at board scale and shrunk to fit; it cannot be focused or clicked. */
function Preview({ type }: { type: WidgetType }) {
  const settings = useSettings((s) => s.settings)
  const cols = useBoardUI((s) => s.grid.cols)
  const widget = useMemo(() => newWidget(type, settings), [type, settings])
  const Component = REGISTRY[type].Component as ComponentType<WidgetProps<WidgetType>>
  const { cellW, cellH, gapX, gapY } = boardMetrics(settings.grid)
  const { w, h } = widgetSpan(widget, cols)
  const width = w * cellW + (w - 1) * gapX
  const height = h * cellH + (h - 1) * gapY
  const scale = Math.min(PREVIEW.w / width, PREVIEW.h / height)
  return (
    <div className="gallery-preview" inert aria-hidden>
      <div style={{ width: width * scale, height: height * scale }}>
        <div
          className={`widget${type === 'clock' ? '' : ' material mat-regular squircle shape-panel'}`}
          style={{ width, height, transform: `scale(${scale})`, transformOrigin: '0 0' }}
        >
          <Component widget={widget} size={widget.size} preview />
        </div>
      </div>
    </div>
  )
}

/** Every widget type with a live preview; choosing one calls `onAdd`. */
export function Gallery({ onAdd, columns }: { onAdd: (type: WidgetType) => void; columns: 2 | 3 }) {
  const hasBattery = useHasBattery()
  const types = (Object.keys(WIDGET_DEFS) as WidgetType[]).filter((type) => type !== 'battery' || hasBattery)
  return (
    <ul className={`grid gap-2 ${columns === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
      {types.map((type) => {
        const Icon = REGISTRY[type].icon
        return (
          <li key={type} className="flex">
            <button type="button" className="gallery-tile" onClick={() => onAdd(type)}>
              <Preview type={type} />
              <span className="flex items-center gap-1.5">
                <Icon size={13} strokeWidth={1.9} aria-hidden className="text-secondary" />
                {WIDGET_DEFS[type].name}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Opened by "Add Widget Here…": the chosen widget lands at the clicked cell. */
export function GalleryDialog() {
  const gallery = useUI((s) => s.gallery)
  return <AnimatePresence>{gallery && <GallerySheet key="gallery" />}</AnimatePresence>
}

function GallerySheet() {
  const at = useUI((s) => s.gallery)
  const close = useUI((s) => s.closeGallery)
  const titleId = useId()
  return (
    <Dialog onClose={close} labelledBy={titleId} className="w-[600px] max-w-full">
      <div className="flex max-h-[calc(100dvh-48px)] flex-col gap-3 p-5">
        <div className="flex items-center justify-between pl-1">
          <h2 id={titleId} className="text-[15px] font-semibold tracking-[-0.01em]">
            Add Widget
          </h2>
          <button type="button" className="btn btn-quiet btn-icon text-secondary" aria-label="Close" onClick={close}>
            <X size={16} strokeWidth={2} />
          </button>
        </div>
        <div className="-m-1 min-h-0 flex-1 overflow-y-auto overscroll-contain p-1">
          <Gallery
            columns={3}
            onAdd={(type) => {
              addWidget(type, at ?? undefined)
              close()
            }}
          />
        </div>
      </div>
    </Dialog>
  )
}
