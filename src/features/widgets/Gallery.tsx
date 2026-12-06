import { AnimatePresence, m } from 'motion/react'
import { X } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { spring } from '../../design/motion'
import { useLiquidGlass } from '../../lib/liquidGlass'
import { useEscape } from '../../lib/useEscape'
import { useBoardUI, type BoardCell } from '../../state/board'
import { useSettings } from '../../state/settings'
import { useUI } from '../../state/ui'
import { newWidget } from '../../state/widgets'
import { gridOrigin } from '../board/drag'
import { boardMetrics } from '../board/geometry'
import { addWidget } from './actions'
import { hasBattery, type BatteryReading } from './battery/battery'
import { WIDGET_DEFS, widgetSpan, type WidgetType } from './defs'
import { REGISTRY, type WidgetProps } from './registry'

const PREVIEW = { w: 150, h: 92 }

function useHasBattery(): boolean {
  const [has, setHas] = useState(false)
  useEffect(() => {
    let live = true
    const getBattery = (navigator as Navigator & { getBattery?: () => Promise<BatteryReading> }).getBattery
    void getBattery?.call(navigator).then(
      (battery) => live && setHas(hasBattery(battery)),
      () => live && setHas(false),
    )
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

const GAP = 12
const MARGIN = 8

/** Opened by "Add Widget Here…": non-modal, beside the clicked cell, which the chosen widget takes. */
export function GalleryDialog() {
  const gallery = useUI((s) => s.gallery)
  return <AnimatePresence>{gallery && <GalleryPopover key="gallery" at={gallery} />}</AnimatePresence>
}

function GalleryPopover({ at }: { at: BoardCell }) {
  const close = useUI((s) => s.closeGallery)
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const [place, setPlace] = useState({ left: 0, top: 0, ready: false })

  useEscape(close)
  useLiquidGlass(ref, { frost: 10 })

  // Beside the cell, on whichever side has room, kept on screen.
  useLayoutEffect(() => {
    const el = ref.current
    const { view, grid } = useBoardUI.getState()
    if (!el || !view) return
    const { cellW, cellH, pitchX, pitchY } = view.metrics
    const origin = gridOrigin(view.element.getBoundingClientRect(), grid, view.metrics)
    const left = origin.x + at.x * pitchX
    const top = origin.y + at.y * pitchY
    const { width, height } = el.getBoundingClientRect()
    const right = left + cellW + GAP
    setPlace({
      left: right + width <= innerWidth - MARGIN ? right : Math.max(MARGIN, left - GAP - width),
      top: Math.min(Math.max(MARGIN, top + cellH / 2 - height / 2), Math.max(MARGIN, innerHeight - height - MARGIN)),
      ready: true,
    })
  }, [at])

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    ref.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
    const onPointer = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && close()
    addEventListener('pointerdown', onPointer, true)
    addEventListener('resize', close)
    return () => {
      removeEventListener('pointerdown', onPointer, true)
      removeEventListener('resize', close)
      if (previous?.isConnected) previous.focus({ preventScroll: true })
    }
  }, [close])

  return (
    <m.div
      ref={ref}
      role="dialog"
      aria-labelledby={titleId}
      className="material mat-float squircle shape-panel fixed z-40 flex max-h-[calc(100dvh-16px)] w-[360px] flex-col gap-3 p-4"
      style={{ left: place.left, top: place.top, visibility: place.ready ? 'visible' : 'hidden' }}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.12 } }}
      transition={spring.snappy}
    >
      <div className="flex items-center justify-between pl-1">
        <h2 id={titleId} className="text-[14px] font-semibold tracking-[-0.01em]">
          Add Widget
        </h2>
        <button type="button" className="btn btn-quiet -mr-2 !px-2" aria-label="Close" onClick={close}>
          <X size={15} strokeWidth={2} aria-hidden />
        </button>
      </div>
      <div className="-m-1 min-h-0 flex-1 overflow-y-auto overscroll-contain p-1">
        <Gallery
          columns={2}
          onAdd={(type) => {
            addWidget(type, at)
            close()
          }}
        />
      </div>
    </m.div>
  )
}
