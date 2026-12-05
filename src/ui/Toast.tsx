import { AnimatePresence, m } from 'motion/react'
import { useEffect, useRef } from 'react'
import { spring } from '../design/motion'
import { useLiquidGlass } from '../lib/liquidGlass'
import { useUI, type Toast } from '../state/ui'

export function ToastHost() {
  const toast = useUI((s) => s.toast)
  const dismiss = useUI((s) => s.dismissToast)

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(dismiss, toast.action ? 5000 : 3200)
    return () => window.clearTimeout(timer)
  }, [toast, dismiss])

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center" role="status" aria-live="polite">
      <AnimatePresence>{toast && <ToastSurface key={toast.id} toast={toast} onDismiss={dismiss} />}</AnimatePresence>
    </div>
  )
}

function ToastSurface({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useLiquidGlass(ref)
  return (
    <m.div
      ref={ref}
      className="material mat-float pointer-events-auto flex h-10 items-center gap-2 rounded-full pr-1.5 pl-5"
      initial={{ opacity: 0, y: 14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.16 } }}
      transition={spring.snappy}
    >
      <span className={toast.tone === 'error' ? 'text-[rgb(var(--danger))]' : ''}>{toast.message}</span>
      {toast.action ? (
        <button
          type="button"
          className="btn btn-quiet font-semibold text-[rgb(var(--accent))]"
          onClick={() => {
            toast.action!.run()
            onDismiss()
          }}
        >
          {toast.action.label}
        </button>
      ) : (
        <span className="w-2.5" />
      )}
    </m.div>
  )
}
