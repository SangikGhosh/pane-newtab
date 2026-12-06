import { X } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentType } from 'react'
import { spring } from '../../design/motion'
import { useLiquidGlass } from '../../lib/liquidGlass'
import { useEscape } from '../../lib/useEscape'
import { useUI } from '../../state/ui'
import { useWidgets } from '../../state/widgets'
import { WIDGET_DEFS, type WidgetType } from './defs'
import { REGISTRY, type WidgetProps } from './registry'

const GAP = 12
const MARGIN = 8

export function WidgetOptions() {
  const id = useUI((s) => s.widgetOptions)
  return <AnimatePresence>{id && <OptionsPopover key={id} id={id} />}</AnimatePresence>
}

/** Non-modal: the widget stays visible beside it, so changes preview live. */
function OptionsPopover({ id }: { id: string }) {
  const widget = useWidgets((s) => s.widgets.find((w) => w.id === id))
  const close = useUI((s) => s.closeWidgetOptions)
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const [place, setPlace] = useState({ left: 0, top: 0, ready: false })

  useEscape(close)
  useLiquidGlass(ref, { frost: 10 })

  useEffect(() => {
    if (!widget) close()
  }, [widget, close])

  // Beside the widget, on whichever side has room, kept on screen.
  useLayoutEffect(() => {
    const el = ref.current
    const anchor = document.querySelector(`[data-widget-id="${id}"]`)?.getBoundingClientRect()
    if (!el || !anchor) return
    const { width, height } = el.getBoundingClientRect()
    const right = anchor.right + GAP
    const left = right + width <= innerWidth - MARGIN ? right : Math.max(MARGIN, anchor.left - GAP - width)
    setPlace({ left, top: Math.min(Math.max(MARGIN, anchor.top), Math.max(MARGIN, innerHeight - height - MARGIN)), ready: true })
  }, [id, widget?.size])

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    ref.current?.querySelector<HTMLElement>('button, input, select')?.focus({ preventScroll: true })
    const onPointer = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && close()
    addEventListener('pointerdown', onPointer, true)
    addEventListener('resize', close)
    return () => {
      removeEventListener('pointerdown', onPointer, true)
      removeEventListener('resize', close)
      if (previous?.isConnected) previous.focus({ preventScroll: true })
    }
  }, [close])

  if (!widget) return null
  const { Options, icon: Icon } = REGISTRY[widget.type]
  const Body = Options as ComponentType<WidgetProps<WidgetType>> | undefined

  return (
    <m.div
      ref={ref}
      role="dialog"
      aria-labelledby={titleId}
      className="material mat-float squircle shape-panel fixed z-40 flex w-[320px] flex-col gap-3 p-4"
      style={{ left: place.left, top: place.top, visibility: place.ready ? 'visible' : 'hidden' }}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.12 } }}
      transition={spring.snappy}
    >
      <div className="flex items-center gap-2">
        <Icon size={16} strokeWidth={1.9} aria-hidden className="text-secondary" />
        <h2 id={titleId} className="flex-1 text-[14px] font-semibold tracking-[-0.01em]">
          {WIDGET_DEFS[widget.type].name}
        </h2>
        <button type="button" className="btn btn-quiet -mr-2 !px-2" aria-label="Close" onClick={close}>
          <X size={15} strokeWidth={2} aria-hidden />
        </button>
      </div>
      {Body && <Body widget={widget} size={widget.size} />}
    </m.div>
  )
}
